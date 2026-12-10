import { createHash } from "node:crypto";
import { config } from "@/lib/config";
import { one, q, withTx } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { openSupportCase, PROVIDER_ACTOR } from "@/modules/orders/common";
import { verifyAttempt } from "./verify";

/**
 * Webhook ingress (TRD §7.4). Novac's documentation defines no signature for webhooks, only a source address
 * (18.233.137.110, which Novac says it may add to with notice). So every payload is a HINT, never evidence: it is
 * deduplicated and recorded with a `trusted` flag that only says whether it came from a documented address, and it can
 * do exactly one thing: make Cadenro verify the attempt with the provider itself. Nothing in a payload can mark money
 * as received (T10). Novac asks for HTTP 200 on receipt and retries three times, five seconds apart, otherwise.
 */

/** Current and earlier merchant references: CDN-XXXX-XXXX-PAY1 (now) and CDN-XXXX-XXXX-1 (sample data before 11 December 2026). */
const MERCHANT_REF = /^CDN-[0-9A-Z]{4}-[0-9A-Z]{4}-(?:PAY)?\d{1,3}$/;
const MAX_BYTES = 64 * 1024;

function collectReferences(value: unknown, out: Set<string>, depth = 0): void {
  if (depth > 6 || out.size > 20) return;
  if (typeof value === "string") {
    if (MERCHANT_REF.test(value)) out.add(value);
  } else if (Array.isArray(value)) {
    for (const v of value) collectReferences(v, out, depth + 1);
  } else if (value && typeof value === "object") {
    for (const v of Object.values(value as Record<string, unknown>)) collectReferences(v, out, depth + 1);
  }
}

/** Whether a source address is one Novac documents for its webhooks (NOVAC_WEBHOOK_ALLOWED_IPS). */
export function isAllowlistedSource(ip: string): boolean {
  return config()
    .NOVAC_WEBHOOK_ALLOWED_IPS.split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .includes(ip.trim());
}

export interface WebhookIngestResult {
  duplicate: boolean;
  trusted: boolean;
  candidateReferences: number;
  verified: Array<{ merchantReference: string; status: string }>;
}

/** The documented Novac shape: { data: { transactionReference, status, … }, notify, notifyType }. */
function notifyTypeOf(parsed: unknown): string | null {
  const p = parsed as { data?: { status?: unknown }; notifyType?: unknown } | null;
  if (typeof p?.notifyType === "string") return p.notifyType.toLowerCase();
  if (typeof p?.data?.status === "string") return p.data.status.toLowerCase();
  return null;
}

export async function ingestUntrustedWebhook(rawBody: string, source: { ip: string }): Promise<WebhookIngestResult> {
  if (rawBody.length > MAX_BYTES) throw new DomainError("VALIDATION_ERROR", "Payload too large.");
  const cfg = config();
  const provider = cfg.PAYMENT_MODE === "mock" ? "mock" : "novac";
  const trusted = provider === "novac" && isAllowlistedSource(source.ip);
  const payloadHash = createHash("sha256").update(rawBody).digest("hex");

  let parsed: unknown = null;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    parsed = null;
  }
  const notifyType = notifyTypeOf(parsed);
  const refs = new Set<string>();
  collectReferences(parsed, refs);
  const first = [...refs][0] ?? null;

  const inserted = await one<{ id: string }>(
    `insert into payment_events (provider, mode, dedupe_key, payload_hash, merchant_reference, trusted)
     values ($1, $2, $3, $3, $4, $5) on conflict (provider, mode, dedupe_key) do nothing returning id`,
    [provider, cfg.PAYMENT_MODE, payloadHash, first, trusted],
  );
  if (!inserted) return { duplicate: true, trusted, candidateReferences: refs.size, verified: [] };

  const verified: WebhookIngestResult["verified"] = [];
  for (const ref of refs) {
    const known = await one<{ id: string; status: string; order_id: string; vendor_id: string }>(
      "select a.id, a.status, a.order_id, o.vendor_id from payment_attempts a join orders o on o.id = a.order_id where a.merchant_reference = $1 and a.provider = $2 and a.mode = $3",
      [ref, provider, cfg.PAYMENT_MODE],
    );
    if (!known) continue;
    // A reversal of money already credited cannot be undone by a hint; a person confirms it and runs the refund process.
    if (notifyType === "reversed" && known.status === "VERIFIED") {
      await withTx((tx) =>
        openSupportCase(tx, {
          vendorId: known.vendor_id,
          orderId: known.order_id,
          paymentAttemptId: known.id,
          type: "OTHER",
          severity: "HIGH",
          summary: `The provider reports that payment ${ref} was reversed after it was verified${trusted ? "" : " (reported from an unrecognised address)"}. Confirm it in the Novac dashboard, then record the refund and resolve the order.`,
          dedupeKey: `case:reversed:${known.id}`,
        }),
      );
      verified.push({ merchantReference: ref, status: "REVERSAL_REPORTED" });
      continue;
    }
    try {
      const out = await verifyAttempt(ref, PROVIDER_ACTOR, trusted ? "webhook" : "webhook_untrusted");
      verified.push({ merchantReference: ref, status: out.attemptStatus });
    } catch (err) {
      if (!(err instanceof DomainError && err.code === "PROVIDER_UNAVAILABLE")) throw err;
      verified.push({ merchantReference: ref, status: "PROVIDER_UNAVAILABLE" });
    }
  }
  await q("update payment_events set processing_state = $2, processed_at = now() where id = $1", [inserted.id, verified.length ? "PROCESSED" : "IGNORED"]);
  return { duplicate: false, trusted, candidateReferences: refs.size, verified };
}
