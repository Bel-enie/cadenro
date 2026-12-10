import { createHash } from "node:crypto";
import { config } from "@/lib/config";
import { one, q } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { PROVIDER_ACTOR } from "@/modules/orders/common";
import { verifyAttempt } from "./verify";

/**
 * Webhook ingress (TRD §7.4). No Novac signature scheme is documented, so every payload is an UNTRUSTED HINT:
 * it is deduplicated and recorded, and may only trigger an independent verification against the provider.
 * Nothing in the payload can mark money as received (T10).
 */

const MERCHANT_REF = /^CDN-[0-9A-Z]{4}-[0-9A-Z]{4}-\d{1,3}$/;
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

export interface WebhookIngestResult {
  duplicate: boolean;
  candidateReferences: number;
  verified: Array<{ merchantReference: string; status: string }>;
}

export async function ingestUntrustedWebhook(rawBody: string): Promise<WebhookIngestResult> {
  if (rawBody.length > MAX_BYTES) throw new DomainError("VALIDATION_ERROR", "Payload too large.");
  const cfg = config();
  const provider = cfg.PAYMENT_MODE === "mock" ? "mock" : "novac";
  const payloadHash = createHash("sha256").update(rawBody).digest("hex");

  let parsed: unknown = null;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    parsed = null;
  }
  const refs = new Set<string>();
  collectReferences(parsed, refs);
  const first = [...refs][0] ?? null;

  const inserted = await one<{ id: string }>(
    `insert into payment_events (provider, mode, dedupe_key, payload_hash, merchant_reference, trusted)
     values ($1, $2, $3, $3, $4, false) on conflict (provider, mode, dedupe_key) do nothing returning id`,
    [provider, cfg.PAYMENT_MODE, payloadHash, first],
  );
  if (!inserted) return { duplicate: true, candidateReferences: refs.size, verified: [] };

  const verified: WebhookIngestResult["verified"] = [];
  for (const ref of refs) {
    const known = await one("select 1 from payment_attempts where merchant_reference = $1 and provider = $2 and mode = $3", [ref, provider, cfg.PAYMENT_MODE]);
    if (!known) continue;
    try {
      const out = await verifyAttempt(ref, PROVIDER_ACTOR, "webhook_hint");
      verified.push({ merchantReference: ref, status: out.attemptStatus });
    } catch (err) {
      if (!(err instanceof DomainError && err.code === "PROVIDER_UNAVAILABLE")) throw err;
      verified.push({ merchantReference: ref, status: "PROVIDER_UNAVAILABLE" });
    }
  }
  await q("update payment_events set processing_state = $2, processed_at = now() where id = $1", [inserted.id, verified.length ? "PROCESSED" : "IGNORED"]);
  return { duplicate: false, candidateReferences: refs.size, verified };
}
