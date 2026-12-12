import { config } from "@/lib/config";
import { one, q, withTx } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { lockOrder, recordStatusEvent, audit } from "@/modules/orders/common";
import { getPaymentProvider, providerFor } from "./index";
import { ProviderDuplicateReferenceError, ProviderUnavailableError, ProviderUncertainError, type PaymentProvider } from "./provider";
import { verifyAttempt } from "./verify";

/**
 * External checkout (TRD §7.2): create or reuse a payment attempt inside a transaction, call the provider
 * outside any lock, then store the result. A lost response never produces a second charge.
 */

export interface AttemptRow {
  id: string;
  order_id: string;
  provider: string;
  mode: string;
  merchant_reference: string;
  provider_txn_ref: string | null;
  idempotency_key: string;
  expected_amount_kobo: string;
  currency: string;
  verified_amount_kobo: string | null;
  verified_at: Date | null;
  status: "CREATED" | "CHECKOUT_PENDING" | "VERIFIED" | "FAILED" | "EXPIRED" | "UNKNOWN" | "QUARANTINED";
  checkout_url: string | null;
  provider_status: string | null;
  check_count: number;
  created_at: Date;
}

export interface CheckoutDto {
  attemptId: string;
  merchantReference: string;
  checkoutUrl: string | null;
  status: AttemptRow["status"];
  holdExpiresAt: string;
  amountKobo: string;
  providerLabel: string;
}

/** Only URLs the provider is documented to issue may be shown to a customer; production additionally insists on https. */
export function assertAllowedCheckoutUrl(provider: PaymentProvider, url: string): void {
  if (!provider.isCheckoutUrlAllowed(url) || (!url.startsWith("https://") && config().APP_ENV === "production")) {
    throw new DomainError("PROVIDER_UNAVAILABLE", "The provider returned an unexpected checkout address.");
  }
}

export interface StartCheckoutOptions {
  /** Trusted server code (the sample seed) may pin the provider; customers always get the configured one. */
  provider?: PaymentProvider;
  depth?: number;
}

/**
 * How long a CREATED attempt with no provider answer yet counts as "being created by a concurrent request" (two tabs,
 * a double submit). Longer than the provider's own timeout (Novac: 8 s), so the first request has either finished
 * or recorded an outcome by then. An older one, or one marked uncertain, is a lost response and is resumed instead.
 */
const IN_FLIGHT_MS = 12_000;

/** Waits for a concurrent create of the same attempt to finish; returns the attempt as it then stands. */
async function settleInFlight(attemptId: string): Promise<AttemptRow | undefined> {
  for (;;) {
    const a = await one<AttemptRow & { age_ms: number }>(
      "select *, (extract(epoch from now() - created_at) * 1000)::float8 as age_ms from payment_attempts where id = $1",
      [attemptId],
    );
    if (!a || a.status !== "CREATED" || a.provider_status !== null || a.age_ms > IN_FLIGHT_MS) return a;
    await new Promise((r) => setTimeout(r, 300));
  }
}

type Prepared =
  | { kind: "reuse"; attempt: AttemptRow; holdExpiresAt: Date }
  | { kind: "uncertain"; attempt: AttemptRow; holdExpiresAt: Date }
  | { kind: "created"; attempt: AttemptRow; holdExpiresAt: Date; returnUrl: string };

export async function startCheckout(studentId: string, orderId: string, idempotencyKey: string, opts: StartCheckoutOptions = {}): Promise<CheckoutDto> {
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(idempotencyKey)) throw new DomainError("VALIDATION_ERROR", "A valid Idempotency-Key header is required.");
  const cfg = config();
  const provider = opts.provider ?? getPaymentProvider();
  const depth = opts.depth ?? 0;

  const prepared = await withTx<Prepared>(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (!order || order.student_id !== studentId) throw new DomainError("NOT_FOUND", "Order not found.");
    if (order.payment_state === "VERIFIED") throw new DomainError("INVALID_TRANSITION", "This order is already paid.");
    if (order.fulfillment_state === "CANCELLED") throw new DomainError("INVALID_TRANSITION", "This order was cancelled.");
    const held = await one<{ id: string; expires_at: Date; live: boolean }>(
      "select id, expires_at, expires_at > now() as live from reservations where order_id = $1 and state = 'HELD'",
      [orderId],
      tx,
    );
    if (!held || !held.live) throw new DomainError("HOLD_EXPIRED", "Your reservation expired. Please choose a pickup window again.");

    // Only attempts made with the provider in use are reused; an attempt left by another provider/mode stays with its own provider.
    const byKey = await one<AttemptRow>("select * from payment_attempts where order_id = $1 and idempotency_key = $2 and provider = $3 and mode = $4", [orderId, idempotencyKey, provider.name, provider.mode], tx);
    if (byKey?.status === "CHECKOUT_PENDING" && byKey.checkout_url) return { kind: "reuse", attempt: byKey, holdExpiresAt: held.expires_at };
    if (byKey?.status === "CREATED") return { kind: "uncertain", attempt: byKey, holdExpiresAt: held.expires_at };
    // The attempt made with this key has ended (failed, expired, unknown or quarantined): a new try needs a new key.
    if (byKey) throw new DomainError("PAYMENT_UNCERTAIN", "That payment attempt has ended. Tap Pay again to start a new one.", { retryable: true });

    const live = await one<AttemptRow>(
      "select * from payment_attempts where order_id = $1 and status = 'CHECKOUT_PENDING' and checkout_url is not null and provider = $2 and mode = $3 order by created_at desc limit 1",
      [orderId, provider.name, provider.mode],
      tx,
    );
    if (live) return { kind: "reuse", attempt: live, holdExpiresAt: held.expires_at };

    const uncertain = await one<AttemptRow>("select * from payment_attempts where order_id = $1 and status = 'CREATED' and provider = $2 and mode = $3 order by created_at desc limit 1", [orderId, provider.name, provider.mode], tx);
    if (uncertain) return { kind: "uncertain", attempt: uncertain, holdExpiresAt: held.expires_at };

    const seq = await one<{ n: string }>("select count(*)::text as n from payment_attempts where order_id = $1", [orderId], tx);
    // Provider references must be 16–50 characters (Novac); CDN-XXXX-XXXX-PAY1 is 18 and reads as "payment attempt 1".
    const merchantReference = `${order.public_reference}-PAY${Number(seq!.n) + 1}`;
    const attempt = await one<AttemptRow>(
      `insert into payment_attempts (order_id, provider, mode, merchant_reference, idempotency_key, expected_amount_kobo, currency, status)
       values ($1, $2, $3, $4, $5, $6, 'NGN', 'CREATED') returning *`,
      [orderId, provider.name, provider.mode, merchantReference, idempotencyKey, order.total_kobo],
      tx,
    );
    if (order.payment_state === "UNPAID") {
      await q("update orders set payment_state = 'PENDING', version = version + 1, updated_at = now() where id = $1", [orderId], tx);
      await recordStatusEvent(tx, { orderId, domain: "PAYMENT", from: "UNPAID", to: "PENDING", actor: { type: "STUDENT", id: studentId } });
    }
    await audit(tx, { actor: { type: "STUDENT", id: studentId }, vendorId: order.vendor_id, action: "checkout.start", objectType: "payment_attempt", objectId: attempt!.id, metadata: { mode: provider.mode } });
    return { kind: "created", attempt: attempt!, holdExpiresAt: held.expires_at, returnUrl: `${cfg.APP_URL}/app/orders/${orderId}` };
  });

  const toDto = (a: AttemptRow, holdExpiresAt: Date): CheckoutDto => ({
    attemptId: a.id,
    merchantReference: a.merchant_reference,
    checkoutUrl: a.checkout_url,
    status: a.status,
    holdExpiresAt: holdExpiresAt.toISOString(),
    amountKobo: a.expected_amount_kobo,
    providerLabel: provider.label,
  });

  if (prepared.kind === "reuse") return toDto(prepared.attempt, prepared.holdExpiresAt);

  if (prepared.kind === "uncertain") {
    // Another request may be creating this very attempt right now: wait for it rather than second-guess it, so a
    // double submit gets the same checkout address instead of a duplicate-reference error.
    const settled = await settleInFlight(prepared.attempt.id);
    if (settled && settled.status !== "CREATED") {
      if ((settled.status === "CHECKOUT_PENDING" && settled.checkout_url) || settled.status === "VERIFIED") return toDto(settled, prepared.holdExpiresAt);
      // The concurrent create failed or ended uncertain: start over once, which opens a fresh attempt if one is allowed.
      if (depth > 0) throw new DomainError("PAYMENT_UNCERTAIN", "We could not start the payment. Please try again.", { retryable: true });
      return startCheckout(studentId, orderId, idempotencyKey, { ...opts, depth: depth + 1 });
    }
    // A previous create may or may not have reached the provider. Ask before doing anything else.
    const verified = await verifyAttempt(prepared.attempt.merchant_reference, { type: "STUDENT", id: studentId }, "checkout_resume");
    if (verified.attemptStatus === "VERIFIED") return toDto(verified.attempt, prepared.holdExpiresAt);
    if (verified.providerStatus === "not_found") {
      await q("update payment_attempts set status = 'FAILED', provider_status = 'never_created', updated_at = now() where id = $1 and status = 'CREATED'", [prepared.attempt.id]);
      if (depth > 0) throw new DomainError("PAYMENT_UNCERTAIN", "We could not start the payment. Please try again.", { retryable: true });
      return startCheckout(studentId, orderId, idempotencyKey, { ...opts, depth: depth + 1 });
    }
    // Provider knows the reference: resume it using the same merchant reference (provider-side idempotency), no new charge.
    return finishCreate(prepared.attempt, prepared.holdExpiresAt, `${cfg.APP_URL}/app/orders/${orderId}`, toDto);
  }

  return finishCreate(prepared.attempt, prepared.holdExpiresAt, prepared.returnUrl, toDto);
}

async function finishCreate(attempt: AttemptRow, holdExpiresAt: Date, returnUrl: string, toDto: (a: AttemptRow, h: Date) => CheckoutDto): Promise<CheckoutDto> {
  const provider = providerFor(attempt.provider, attempt.mode);
  const ctx = await one<{ payment_account_ref: string | null; public_reference: string; email: string; display_name: string | null }>(
    "select v.payment_account_ref, o.public_reference, u.email, u.display_name from orders o join vendors v on v.id = o.vendor_id join users u on u.id = o.student_id where o.id = $1",
    [attempt.order_id],
  );
  if (!ctx?.payment_account_ref) throw new DomainError("PROVIDER_UNAVAILABLE", "This vendor has no payment account configured.");
  const [firstName = "", ...rest] = (ctx.display_name ?? "").trim().split(/\s+/);

  let result;
  try {
    result = await provider.createCheckout({
      orderId: attempt.order_id,
      publicReference: ctx.public_reference,
      merchantReference: attempt.merchant_reference,
      customer: { email: ctx.email, firstName, lastName: rest.join(" ") },
      merchantAccountRef: ctx.payment_account_ref,
      amountKobo: attempt.expected_amount_kobo,
      currency: "NGN",
      returnUrl,
      expiresAt: holdExpiresAt.toISOString(),
      idempotencyKey: attempt.idempotency_key,
    });
  } catch (err) {
    if (err instanceof ProviderUnavailableError) {
      await q("update payment_attempts set status = 'FAILED', provider_status = 'provider_unavailable', updated_at = now() where id = $1 and status = 'CREATED'", [attempt.id]);
      throw new DomainError("PROVIDER_UNAVAILABLE", "Payments are unavailable right now. Your reservation is kept until it expires; please try again shortly.", { retryable: true });
    }
    if (err instanceof ProviderUncertainError) {
      await q("update payment_attempts set provider_status = 'uncertain', updated_at = now() where id = $1 and status = 'CREATED'", [attempt.id]);
      throw new DomainError("PAYMENT_UNCERTAIN", "The provider did not respond in time. We will check whether your checkout was created; tap Retry in a moment.", { retryable: true });
    }
    if (err instanceof ProviderDuplicateReferenceError) {
      // The provider already holds a transaction under this reference but we never got its address. Keep the attempt
      // under watch (UNKNOWN is polled and verified like any other) and let the next try open a fresh reference.
      await q("update payment_attempts set status = 'UNKNOWN', provider_status = 'duplicate_reference', updated_at = now() where id = $1 and status = 'CREATED'", [attempt.id]);
      throw new DomainError("PAYMENT_UNCERTAIN", "The provider already holds a checkout for this attempt but did not give us its address. We keep checking it; tap Pay again to start a fresh attempt.", { retryable: true });
    }
    throw err;
  }

  assertAllowedCheckoutUrl(provider, result.checkoutUrl);
  const updated = await one<AttemptRow>(
    `update payment_attempts set status = 'CHECKOUT_PENDING', checkout_url = $2, provider_txn_ref = coalesce(provider_txn_ref, $3), provider_status = 'checkout_created', updated_at = now()
      where id = $1 and status in ('CREATED', 'CHECKOUT_PENDING') returning *`,
    [attempt.id, result.checkoutUrl, result.providerReference ?? null],
  );
  if (!updated) {
    // Status moved underneath us (for example verified by a poll); return whatever is current.
    const current = await one<AttemptRow>("select * from payment_attempts where id = $1", [attempt.id]);
    return toDto(current!, holdExpiresAt);
  }
  return toDto(updated, holdExpiresAt);
}
