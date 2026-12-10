import { config } from "@/lib/config";
import { one, q, withTx } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { lockOrder, recordStatusEvent, audit } from "@/modules/orders/common";
import { getPaymentProvider } from "./index";
import { ProviderUnavailableError, ProviderUncertainError } from "./provider";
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

/** Only URLs we expect from the configured provider may be shown to a customer. */
export function assertAllowedCheckoutUrl(url: string): void {
  const cfg = config();
  const allowedPrefix = cfg.PAYMENT_MODE === "mock" ? `${cfg.APP_URL}/mock-checkout/` : (cfg.NOVAC_API_BASE_URL ?? "https://");
  if (!url.startsWith(allowedPrefix) || (!url.startsWith("https://") && cfg.APP_ENV === "production")) {
    throw new DomainError("PROVIDER_UNAVAILABLE", "The provider returned an unexpected checkout address.");
  }
}

type Prepared =
  | { kind: "reuse"; attempt: AttemptRow; holdExpiresAt: Date }
  | { kind: "uncertain"; attempt: AttemptRow; holdExpiresAt: Date }
  | { kind: "created"; attempt: AttemptRow; holdExpiresAt: Date; returnUrl: string };

export async function startCheckout(studentId: string, orderId: string, idempotencyKey: string, depth = 0): Promise<CheckoutDto> {
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(idempotencyKey)) throw new DomainError("VALIDATION_ERROR", "A valid Idempotency-Key header is required.");
  const cfg = config();
  const provider = getPaymentProvider();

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

    const byKey = await one<AttemptRow>("select * from payment_attempts where order_id = $1 and idempotency_key = $2", [orderId, idempotencyKey], tx);
    if (byKey?.status === "CHECKOUT_PENDING" && byKey.checkout_url) return { kind: "reuse", attempt: byKey, holdExpiresAt: held.expires_at };
    if (byKey?.status === "CREATED") return { kind: "uncertain", attempt: byKey, holdExpiresAt: held.expires_at };

    const live = await one<AttemptRow>(
      "select * from payment_attempts where order_id = $1 and status = 'CHECKOUT_PENDING' and checkout_url is not null order by created_at desc limit 1",
      [orderId],
      tx,
    );
    if (live) return { kind: "reuse", attempt: live, holdExpiresAt: held.expires_at };

    const uncertain = await one<AttemptRow>("select * from payment_attempts where order_id = $1 and status = 'CREATED' order by created_at desc limit 1", [orderId], tx);
    if (uncertain) return { kind: "uncertain", attempt: uncertain, holdExpiresAt: held.expires_at };

    const seq = await one<{ n: string }>("select count(*)::text as n from payment_attempts where order_id = $1", [orderId], tx);
    const merchantReference = `${order.public_reference}-${Number(seq!.n) + 1}`;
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
    // A previous create may or may not have reached the provider. Ask before doing anything else.
    const verified = await verifyAttempt(prepared.attempt.merchant_reference, { type: "STUDENT", id: studentId }, "checkout_resume");
    if (verified.attemptStatus === "VERIFIED") return toDto(verified.attempt, prepared.holdExpiresAt);
    if (verified.providerStatus === "not_found") {
      await q("update payment_attempts set status = 'FAILED', provider_status = 'never_created', updated_at = now() where id = $1 and status = 'CREATED'", [prepared.attempt.id]);
      if (depth > 0) throw new DomainError("PAYMENT_UNCERTAIN", "We could not start the payment. Please try again.", { retryable: true });
      return startCheckout(studentId, orderId, idempotencyKey, depth + 1);
    }
    // Provider knows the reference: resume it using the same merchant reference (provider-side idempotency), no new charge.
    return finishCreate(prepared.attempt, prepared.holdExpiresAt, `${cfg.APP_URL}/app/orders/${orderId}`, toDto);
  }

  return finishCreate(prepared.attempt, prepared.holdExpiresAt, prepared.returnUrl, toDto);
}

async function finishCreate(attempt: AttemptRow, holdExpiresAt: Date, returnUrl: string, toDto: (a: AttemptRow, h: Date) => CheckoutDto): Promise<CheckoutDto> {
  const provider = getPaymentProvider();
  const vendor = await one<{ payment_account_ref: string | null }>("select v.payment_account_ref from vendors v join orders o on o.vendor_id = v.id where o.id = $1", [attempt.order_id]);
  if (!vendor?.payment_account_ref) throw new DomainError("PROVIDER_UNAVAILABLE", "This vendor has no payment account configured.");

  let result;
  try {
    result = await provider.createCheckout({
      orderId: attempt.order_id,
      merchantReference: attempt.merchant_reference,
      merchantAccountRef: vendor.payment_account_ref,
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
    throw err;
  }

  assertAllowedCheckoutUrl(result.checkoutUrl);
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
