import { one, q, withTx, type Tx } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { toKobo } from "@/lib/money";
import { checkEventFit } from "@/modules/events/capacity";
import { formatWindowWAT } from "@/lib/time";
import {
  audit,
  convertHeldToAllocated,
  enqueueOutbox,
  lockOrderGraph,
  openSupportCase,
  PROVIDER_ACTOR,
  recordStatusEvent,
  releaseHeld,
  tryAllocateDirect,
  type Actor,
} from "@/modules/orders/common";
import { notify } from "@/modules/notifications";
import type { AttemptRow } from "./checkout";
import { providerFor } from "./index";
import { ProviderUnavailableError, type VerificationResult } from "./provider";

/**
 * Independent payment verification and allocation commit (TRD §7.3).
 * Only an authoritative provider "success" for the right merchant, reference, amount and currency can
 * establish a paid order. Everything else is recorded, never silently discarded.
 */

export type CommitOutcome =
  | "ALREADY_VERIFIED"
  | "VERIFIED_ALLOCATED"
  | "VERIFIED_REACQUIRED"
  | "VERIFIED_EXCEPTION"
  | "EXCESS_PAYMENT"
  | "AMOUNT_MISMATCH"
  | "QUARANTINED";

export interface VerifyOutcome {
  attempt: AttemptRow;
  attemptStatus: AttemptRow["status"];
  providerStatus?: string;
  commit?: CommitOutcome;
}

export async function verifyAttempt(merchantReference: string, actor: Actor, trigger: string): Promise<VerifyOutcome> {
  const attempt = await one<AttemptRow>("select * from payment_attempts where merchant_reference = $1", [merchantReference]);
  if (!attempt) throw new DomainError("NOT_FOUND", "Payment attempt not found.");
  if (attempt.status === "VERIFIED" || attempt.status === "QUARANTINED") return { attempt, attemptStatus: attempt.status, commit: "ALREADY_VERIFIED" };

  const provider = providerFor(attempt.provider, attempt.mode);
  let result: VerificationResult;
  try {
    result = await provider.verifyPayment({ merchantReference, providerReference: attempt.provider_txn_ref ?? undefined });
  } catch (err) {
    if (err instanceof ProviderUnavailableError) {
      await q("update payment_attempts set last_checked_at = now(), check_count = check_count + 1, provider_status = 'provider_unavailable', updated_at = now() where id = $1", [attempt.id]);
      throw new DomainError("PROVIDER_UNAVAILABLE", "We could not reach the payment provider. Your order stays pending; we will keep checking.", { retryable: true });
    }
    throw err;
  }

  if (result.status !== "success") {
    const next: AttemptRow["status"] | null =
      result.status === "failed" ? "FAILED" : result.status === "unknown" ? "UNKNOWN" : attempt.status === "CREATED" ? "CREATED" : "CHECKOUT_PENDING";
    const updated = await one<AttemptRow>(
      `update payment_attempts
          set status = case when status in ('VERIFIED', 'QUARANTINED') then status else $2 end,
              provider_status = $3, last_checked_at = now(), check_count = check_count + 1, updated_at = now()
        where id = $1 returning *`,
      [attempt.id, next, result.providerStatus ?? result.status],
    );
    return { attempt: updated!, attemptStatus: updated!.status, providerStatus: result.providerStatus ?? result.status };
  }

  const commit = await withTx((tx) => commitVerified(tx, attempt.id, result, actor, trigger));
  const fresh = await one<AttemptRow>("select * from payment_attempts where id = $1", [attempt.id]);
  return { attempt: fresh!, attemptStatus: fresh!.status, commit };
}

async function commitVerified(tx: Tx, attemptId: string, v: VerificationResult & { status: "success" }, actor: Actor, trigger: string): Promise<CommitOutcome> {
  // Lock order graph first (canonical order), then the attempt.
  const peek = await one<{ order_id: string }>("select order_id from payment_attempts where id = $1", [attemptId], tx);
  const g = await lockOrderGraph(tx, peek!.order_id);
  if (!g) throw new Error("order vanished");
  const attempt = await one<AttemptRow>("select * from payment_attempts where id = $1 for update", [attemptId], tx);
  if (!attempt) throw new Error("attempt vanished");
  if (attempt.status === "VERIFIED" || attempt.status === "QUARANTINED") return "ALREADY_VERIFIED";
  const { order } = g;
  const correlationId = `${trigger}:${attemptId}`;

  const vendor = await one<{ payment_account_ref: string | null; name: string }>("select payment_account_ref, name from vendors where id = $1", [order.vendor_id], tx);

  // Merchant binding: money for an account we cannot confirm as this vendor's is quarantined, never credited.
  if (!vendor?.payment_account_ref || v.merchantAccountRef !== vendor.payment_account_ref) {
    await q(
      "update payment_attempts set status = 'QUARANTINED', provider_status = 'merchant_unconfirmed', provider_txn_ref = coalesce(provider_txn_ref, $2), last_checked_at = now(), check_count = check_count + 1, updated_at = now() where id = $1",
      [attemptId, v.providerTransactionRef],
      tx,
    );
    await openSupportCase(tx, {
      vendorId: order.vendor_id,
      orderId: order.id,
      paymentAttemptId: attemptId,
      type: "MERCHANT_UNCONFIRMED",
      severity: "HIGH",
      summary: `Provider reported success for ${attempt.merchant_reference} but the merchant account does not match this vendor. Verification evidence retained; nothing credited.`,
      dedupeKey: `case:merchant:${attemptId}`,
    });
    await audit(tx, { actor: PROVIDER_ACTOR, vendorId: order.vendor_id, action: "payment.quarantine", objectType: "payment_attempt", objectId: attemptId, metadata: { reason: "merchant_unconfirmed" }, correlationId });
    return "QUARANTINED";
  }

  // Duplicate provider transaction reference across attempts: quarantine the newcomer.
  const dupe = await one<{ id: string }>(
    "select id from payment_attempts where provider = $1 and mode = $2 and provider_txn_ref = $3 and id <> $4",
    [attempt.provider, attempt.mode, v.providerTransactionRef, attemptId],
    tx,
  );
  if (dupe) {
    await q("update payment_attempts set status = 'QUARANTINED', provider_status = 'duplicate_provider_reference', last_checked_at = now(), check_count = check_count + 1, updated_at = now() where id = $1", [attemptId], tx);
    await openSupportCase(tx, {
      vendorId: order.vendor_id,
      orderId: order.id,
      paymentAttemptId: attemptId,
      type: "UNMATCHED_PAYMENT",
      severity: "HIGH",
      summary: `Provider reference for ${attempt.merchant_reference} was already recorded on another attempt. Quarantined for investigation.`,
      dedupeKey: `case:dupe:${attemptId}`,
    });
    return "QUARANTINED";
  }

  const verifiedAmount = toKobo(v.amountKobo);
  const expected = toKobo(attempt.expected_amount_kobo);
  const amountOk = verifiedAmount === expected && v.currency === "NGN";

  await q(
    `update payment_attempts set status = 'VERIFIED', provider_txn_ref = $2, verified_amount_kobo = $3, verified_currency = $4, verified_at = $5,
            provider_status = 'success', last_checked_at = now(), check_count = check_count + 1, updated_at = now() where id = $1`,
    [attemptId, v.providerTransactionRef, v.amountKobo, v.currency, new Date(v.verifiedAt)],
    tx,
  );

  const ledgerKey = `recv:${attempt.provider}:${attempt.mode}:${v.providerTransactionRef}`;
  const insertEntry = (classification: "PRIMARY" | "EXCESS" | "UNMATCHED") =>
    q(
      `insert into financial_entries (vendor_id, order_id, entry_type, classification, payment_attempt_id, amount_kobo, currency, external_ref, dedupe_key, data_mode)
       values ($1, $2, 'PAYMENT_RECEIVED', $3, $4, $5, 'NGN', $6, $7, $8) on conflict (dedupe_key) do nothing`,
      [order.vendor_id, order.id, classification, attemptId, v.amountKobo, v.providerTransactionRef, ledgerKey, order.data_mode],
      tx,
    );

  if (!amountOk) {
    await insertEntry("UNMATCHED");
    await openSupportCase(tx, {
      vendorId: order.vendor_id,
      orderId: order.id,
      paymentAttemptId: attemptId,
      type: "AMOUNT_MISMATCH",
      severity: "HIGH",
      summary: `Verified ${v.amountKobo} ${v.currency} for ${attempt.merchant_reference}; quoted ${attempt.expected_amount_kobo} NGN. Order not confirmed; needs resolution.`,
      dedupeKey: `case:mismatch:${attemptId}`,
    });
    await recordStatusEvent(tx, { orderId: order.id, domain: "PAYMENT", from: order.payment_state, to: order.payment_state, actor: PROVIDER_ACTOR, reason: "amount_mismatch_recorded", correlationId });
    await notify(tx, {
      recipientId: order.student_id,
      type: "payment.mismatch",
      orderId: order.id,
      title: "We received a payment that does not match your order",
      body: `Order ${order.public_reference}: the amount confirmed by the provider differs from the quoted total. Support will resolve this; nothing has been lost.`,
      link: `/app/orders/${order.id}`,
      dedupeKey: `notif:${order.id}:mismatch:${attemptId}`,
    });
    await enqueueOutbox(tx, "order", order.id, "order.payment_mismatch", { vendorId: order.vendor_id, attemptId });
    return "AMOUNT_MISMATCH";
  }

  if (order.primary_payment_attempt_id && order.primary_payment_attempt_id !== attemptId) {
    await insertEntry("EXCESS");
    await openSupportCase(tx, {
      vendorId: order.vendor_id,
      orderId: order.id,
      paymentAttemptId: attemptId,
      type: "EXCESS_PAYMENT",
      severity: "HIGH",
      summary: `A second verified payment (${attempt.merchant_reference}) arrived for order ${order.public_reference}, which is already paid. Refund review required.`,
      dedupeKey: `case:excess:${attemptId}`,
    });
    await notify(tx, {
      recipientId: order.student_id,
      type: "payment.excess",
      orderId: order.id,
      title: "You paid twice for one order",
      body: `Order ${order.public_reference} was already paid. The extra payment is recorded and will be reviewed for refund.`,
      link: `/app/orders/${order.id}`,
      dedupeKey: `notif:${order.id}:excess:${attemptId}`,
    });
    await enqueueOutbox(tx, "order", order.id, "order.excess_payment", { vendorId: order.vendor_id, attemptId });
    return "EXCESS_PAYMENT";
  }

  // Primary payment: credit ledger, mark order paid, then allocate.
  await insertEntry("PRIMARY");
  await q(
    "update orders set payment_state = 'VERIFIED', primary_payment_attempt_id = $2, verified_at = coalesce(verified_at, $3), version = version + 1, updated_at = now() where id = $1",
    [order.id, attemptId, new Date(v.verifiedAt)],
    tx,
  );
  await recordStatusEvent(tx, { orderId: order.id, domain: "PAYMENT", from: order.payment_state, to: "VERIFIED", actor: PROVIDER_ACTOR, reason: trigger, correlationId });

  let outcome: CommitOutcome;
  const window = formatWindowWAT(order.promised_start, order.promised_end);
  if (g.reservation?.state === "HELD" && order.allocation_state === "HELD") {
    await convertHeldToAllocated(tx, g);
    await q("update reservations set state = 'CONVERTED', resolved_at = now() where id = $1 and state = 'HELD'", [g.reservation.id], tx);
    await q("update orders set allocation_state = 'ALLOCATED', updated_at = now() where id = $1", [order.id], tx);
    await recordStatusEvent(tx, { orderId: order.id, domain: "ALLOCATION", from: "HELD", to: "ALLOCATED", actor: PROVIDER_ACTOR, reason: "payment_verified", correlationId });
    outcome = "VERIFIED_ALLOCATED";
  } else {
    // Hold already released (or expiring now): release any lingering hold exactly once, then try to reacquire.
    if (g.reservation?.state === "HELD") {
      await releaseHeld(tx, g);
      await q("update reservations set state = 'RELEASED', release_reason = 'EXPIRED', resolved_at = now() where id = $1 and state = 'HELD'", [g.reservation.id], tx);
      // Re-read counters after release so the direct allocation sees them.
      const refreshed = await lockOrderGraph(tx, order.id);
      g.slot = refreshed!.slot;
      g.budgets = refreshed!.budgets;
    }
    const vendorLead = await one<{ min_lead_minutes: number }>("select min_lead_minutes from vendors where id = $1", [order.vendor_id], tx);
    const nowRow = await one<{ now: Date }>("select now() as now", [], tx);
    const slotStillValid = g.slot.active && g.slot.start_at.getTime() - nowRow!.now.getTime() >= (vendorLead?.min_lead_minutes ?? 0) * 60_000;
    // An event uses kitchen time, not window places: re-run the capacity check under the service-day lock held here.
    const eventFits =
      order.kind !== "EVENT" ||
      (slotStillValid &&
        (
          await checkEventFit(tx, {
            vendorId: order.vendor_id,
            serviceDayId: order.service_day_id,
            dueAt: g.slot.start_at,
            lines: g.items.map((i) => ({ menuItemId: i.menu_item_id, quantity: i.quantity })),
            excludeOrderId: order.id,
            now: nowRow!.now,
          })
        ).fits);
    if (slotStillValid && eventFits && (await tryAllocateDirect(tx, g))) {
      await q("insert into reservations (order_id, slot_id, state, expires_at, resolved_at) values ($1, $2, 'CONVERTED', now(), now())", [order.id, g.slot.id], tx);
      await q("update orders set allocation_state = 'ALLOCATED', updated_at = now() where id = $1", [order.id], tx);
      await recordStatusEvent(tx, { orderId: order.id, domain: "ALLOCATION", from: order.allocation_state, to: "ALLOCATED", actor: PROVIDER_ACTOR, reason: "late_payment_reacquired", correlationId });
      outcome = "VERIFIED_REACQUIRED";
    } else {
      await q("update orders set allocation_state = 'EXCEPTION', updated_at = now() where id = $1", [order.id], tx);
      await recordStatusEvent(tx, { orderId: order.id, domain: "ALLOCATION", from: order.allocation_state, to: "EXCEPTION", actor: PROVIDER_ACTOR, reason: slotStillValid ? "capacity_full_after_late_payment" : "slot_no_longer_valid", correlationId });
      await openSupportCase(tx, {
        vendorId: order.vendor_id,
        orderId: order.id,
        paymentAttemptId: attemptId,
        type: "PAID_UNALLOCATED",
        severity: "HIGH",
        summary:
          order.kind === "EVENT" && slotStillValid
            ? `Event order ${order.public_reference} was paid after its hold expired, and the kitchen can no longer fit it for ${window}. Offer another collection time (with the customer's consent) or a refund.`
            : `Order ${order.public_reference} was paid after its hold expired and the ${window} window is ${slotStillValid ? "full" : "no longer valid"}. Offer an alternative window (with the student's consent) or a refund.`,
        dedupeKey: `case:paid-unallocated:${order.id}`,
      });
      await enqueueOutbox(tx, "order", order.id, "order.allocation_exception", { vendorId: order.vendor_id });
      outcome = "VERIFIED_EXCEPTION";
    }
  }

  await notify(tx, {
    recipientId: order.student_id,
    type: outcome === "VERIFIED_EXCEPTION" ? "payment.verified_exception" : "payment.verified",
    orderId: order.id,
    title: outcome === "VERIFIED_EXCEPTION" ? "Payment received; your pickup window needs attention" : "Payment confirmed",
    body:
      outcome === "VERIFIED_EXCEPTION"
        ? `Order ${order.public_reference} is paid, but the ${window} window filled before your payment was confirmed. ${vendor.name} will offer an alternative or a refund.`
        : `Order ${order.public_reference} at ${vendor.name} is confirmed for ${window}. We'll tell you when it's ready.`,
    link: `/app/orders/${order.id}`,
    dedupeKey: `notif:${order.id}:verified`,
  });
  await enqueueOutbox(tx, "order", order.id, "order.paid", { vendorId: order.vendor_id, outcome });
  await audit(tx, { actor, vendorId: order.vendor_id, action: "payment.commit", objectType: "payment_attempt", objectId: attemptId, metadata: { outcome, trigger }, correlationId });
  return outcome;
}

/** Verifies every non-terminal attempt of an order (newest first). Used by the student "Check payment" action and callbacks. */
export async function verifyOrderPayments(orderId: string, actor: Actor, trigger: string): Promise<VerifyOutcome[]> {
  const attempts = await q<{ merchant_reference: string }>(
    "select merchant_reference from payment_attempts where order_id = $1 and status not in ('VERIFIED', 'QUARANTINED') order by created_at desc",
    [orderId],
  );
  const out: VerifyOutcome[] = [];
  for (const a of attempts) out.push(await verifyAttempt(a.merchant_reference, actor, trigger));
  return out;
}

/**
 * Background poll of pending attempts with exponential backoff; stuck attempts get a reconciliation case after 48h.
 * Checks run one after another and each provider call can take up to its timeout, so a caller that must finish
 * quickly passes `budgetMs`: no new check starts once the budget is spent, and the rest wait for the next run.
 */
/** Minutes before the background poll first checks a new attempt (well inside the 10-minute hold). */
export const FIRST_POLL_AFTER_MINUTES = 5;

export async function pollPendingAttempts(limit = 25, budgetMs?: number): Promise<number> {
  const deadline = budgetMs === undefined ? Infinity : Date.now() + budgetMs;
  const rows = await q<{ merchant_reference: string; id: string; order_id: string; vendor_id: string; age_hours: number }>(
    `select a.merchant_reference, a.id, a.order_id, o.vendor_id, extract(epoch from now() - a.created_at) / 3600 as age_hours
       from payment_attempts a join orders o on o.id = a.order_id
      where (a.status in ('CREATED', 'CHECKOUT_PENDING', 'UNKNOWN')
             -- Novac documents that a failed or abandoned payment can later become successful; keep watching for a day.
             or (a.status = 'FAILED' and a.provider = 'novac' and a.created_at > now() - interval '24 hours'))
        -- A new checkout is left alone for its first ${FIRST_POLL_AFTER_MINUTES} minutes: the customer's return and the webhook check it
        -- at once, and in Novac's test environment a status check on an unpaid checkout marks it completed (no payment
        -- channel), after which the hosted page refuses the customer's card.
        and (a.last_checked_at is not null or a.created_at < now() - make_interval(mins => ${FIRST_POLL_AFTER_MINUTES}))
        and (a.last_checked_at is null or a.last_checked_at < now() - make_interval(secs => 10 * power(2, least(a.check_count, 7))))
        and a.created_at > now() - interval '7 days'
      order by a.created_at limit $1`,
    [limit],
  );
  let checked = 0;
  for (const r of rows) {
    if (Date.now() >= deadline) break;
    try {
      await verifyAttempt(r.merchant_reference, { type: "SYSTEM", id: null }, "poll");
      checked++;
      if (Number(r.age_hours) > 48) {
        await withTx((tx) =>
          openSupportCase(tx, {
            vendorId: r.vendor_id,
            orderId: r.order_id,
            paymentAttemptId: r.id,
            type: "OTHER",
            severity: "LOW",
            summary: `Payment attempt ${r.merchant_reference} has been pending for over 48 hours. Reconcile against the provider's records.`,
            dedupeKey: `case:stuck:${r.id}`,
          }),
        );
      }
    } catch (err) {
      if (!(err instanceof DomainError && err.code === "PROVIDER_UNAVAILABLE")) throw err;
    }
  }
  return checked;
}
