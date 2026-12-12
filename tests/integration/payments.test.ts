import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { applyTestEnv } from "./env";
import { counters, makeUser, makeVendorFixture, resetDb, type VendorFixture } from "./fixtures";

applyTestEnv();
const { q, one, closePool } = await import("@/lib/db");
const { createHold, expireHold } = await import("@/modules/reservations");
const { startCheckout } = await import("@/modules/payments/checkout");
const { verifyAttempt } = await import("@/modules/payments/verify");
const { settleMockTransaction, setMockBehaviour } = await import("@/modules/payments/mock-provider");

const key = () => randomBytes(8).toString("hex");
const SYSTEM = { type: "SYSTEM" as const, id: null };

async function holdAndCheckout(f: VendorFixture, studentId = f.studentId, quantity = 2, itemIndex = 0) {
  const hold = await createHold(studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[itemIndex], quantity, menuVersion: 1 }] }, key());
  const checkout = await startCheckout(studentId, hold.orderId, key());
  return { hold, checkout };
}

const orderState = (id: string) =>
  one<{ payment_state: string; allocation_state: string; fulfillment_state: string; primary_payment_attempt_id: string | null }>(
    "select payment_state, allocation_state, fulfillment_state, primary_payment_attempt_id from orders where id = $1",
    [id],
  );

beforeAll(resetDb);
afterEach(() => setMockBehaviour({ outage: false, timeoutOnCreate: false, createDelayMs: 0 }));
afterAll(closePool);

describe("checkout and independent verification", () => {
  it("creates a pending attempt with a mock checkout URL and never marks paid without provider success (T09 server side)", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const { hold, checkout } = await holdAndCheckout(f);
    expect(checkout.status).toBe("CHECKOUT_PENDING");
    expect(checkout.checkoutUrl).toMatch(/^http:\/\/localhost:3000\/mock-checkout\//);
    expect(checkout.amountKobo).toBe(hold.totalKobo);
    expect((await orderState(hold.orderId))!.payment_state).toBe("PENDING");

    // Simulates the student coming back via the return URL and clicking "Check payment" before paying.
    const outcome = await verifyAttempt(checkout.merchantReference, { type: "STUDENT", id: f.studentId }, "callback");
    expect(outcome.attemptStatus).toBe("CHECKOUT_PENDING");
    expect((await orderState(hold.orderId))!).toMatchObject({ payment_state: "PENDING", allocation_state: "HELD" });
    expect(await q("select id from financial_entries where order_id = $1", [hold.orderId])).toHaveLength(0);
  });

  it("T10/T11: authoritative success commits exactly one ledger entry and one allocation even under concurrent verification", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const { hold, checkout } = await holdAndCheckout(f);
    await settleMockTransaction(checkout.merchantReference, { outcome: "success" });
    const outcomes = await Promise.all(Array.from({ length: 5 }, () => verifyAttempt(checkout.merchantReference, SYSTEM, "poll")));
    expect(outcomes.filter((o) => o.commit === "VERIFIED_ALLOCATED")).toHaveLength(1);
    expect(outcomes.filter((o) => o.commit === "ALREADY_VERIFIED")).toHaveLength(4);
    const entries = await q<{ classification: string; amount_kobo: string }>("select classification, amount_kobo from financial_entries where order_id = $1", [hold.orderId]);
    expect(entries).toEqual([{ classification: "PRIMARY", amount_kobo: hold.totalKobo }]);
    expect(await orderState(hold.orderId)).toMatchObject({ payment_state: "VERIFIED", allocation_state: "ALLOCATED", fulfillment_state: "NOT_STARTED" });
    const c = await counters(f);
    expect(c.budgets[0]).toMatchObject({ held_portions: 0, allocated_portions: 2 });
    expect(c.slots[0]).toMatchObject({ held_units: 0, allocated_units: 2 });
    expect(await q("select id from order_status_events where order_id = $1 and to_state = 'ALLOCATED'", [hold.orderId])).toHaveLength(1);
    expect(await q("select id from notifications where order_id = $1 and type = 'payment.verified'", [hold.orderId])).toHaveLength(1);
  });

  it("T12: amount mismatch is recorded and quarantined for support; the order is not confirmed", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const { hold, checkout } = await holdAndCheckout(f);
    await settleMockTransaction(checkout.merchantReference, { outcome: "success", paidAmountKobo: String(BigInt(hold.totalKobo) - 5000n) });
    const o = await verifyAttempt(checkout.merchantReference, SYSTEM, "poll");
    expect(o.commit).toBe("AMOUNT_MISMATCH");
    expect(await orderState(hold.orderId)).toMatchObject({ payment_state: "PENDING", allocation_state: "HELD", primary_payment_attempt_id: null });
    expect(await q("select id from financial_entries where order_id = $1 and classification = 'UNMATCHED'", [hold.orderId])).toHaveLength(1);
    expect(await q("select id from support_cases where order_id = $1 and type = 'AMOUNT_MISMATCH'", [hold.orderId])).toHaveLength(1);
    expect((await counters(f)).budgets[0]!.allocated_portions).toBe(0);
  });

  it("T12b: a success for a merchant account that is not this vendor's is quarantined with no ledger credit", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const { hold, checkout } = await holdAndCheckout(f);
    await settleMockTransaction(checkout.merchantReference, { outcome: "success", merchantAccountRef: "someone-elses-account" });
    const o = await verifyAttempt(checkout.merchantReference, SYSTEM, "poll");
    expect(o.commit).toBe("QUARANTINED");
    expect(o.attemptStatus).toBe("QUARANTINED");
    expect(await q("select id from financial_entries where order_id = $1", [hold.orderId])).toHaveLength(0);
    expect(await q("select id from support_cases where order_id = $1 and type = 'MERCHANT_UNCONFIRMED'", [hold.orderId])).toHaveLength(1);
    expect((await orderState(hold.orderId))!.payment_state).toBe("PENDING");
  });

  it("T13: a lost create response leaves one uncertain attempt; the retry resumes it without a second charge", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const hold = await createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 1, menuVersion: 1 }] }, key());
    setMockBehaviour({ timeoutOnCreate: true });
    const k = key();
    await expect(startCheckout(f.studentId, hold.orderId, k)).rejects.toMatchObject({ code: "PAYMENT_UNCERTAIN" });
    expect(await q("select id from payment_attempts where order_id = $1 and status = 'CREATED'", [hold.orderId])).toHaveLength(1);
    setMockBehaviour({ timeoutOnCreate: false });
    const resumed = await startCheckout(f.studentId, hold.orderId, k);
    expect(resumed.status).toBe("CHECKOUT_PENDING");
    expect(await q("select id from payment_attempts where order_id = $1", [hold.orderId])).toHaveLength(1);
    expect(await q("select merchant_reference from mock_provider_transactions where merchant_reference = $1", [resumed.merchantReference])).toHaveLength(1);
  });

  it("T13b: checkout pressed at once in several tabs waits for the first create: one attempt, one checkout address", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const hold = await createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 1, menuVersion: 1 }] }, key());
    setMockBehaviour({ createDelayMs: 500 });
    const k = key();
    const results = await Promise.all([startCheckout(f.studentId, hold.orderId, k), startCheckout(f.studentId, hold.orderId, k), startCheckout(f.studentId, hold.orderId, key())]);
    expect(results.every((r) => r.status === "CHECKOUT_PENDING" && r.checkoutUrl)).toBe(true);
    expect(new Set(results.map((r) => r.checkoutUrl)).size).toBe(1);
    const attempts = await q<{ status: string }>("select status from payment_attempts where order_id = $1", [hold.orderId]);
    expect(attempts).toEqual([{ status: "CHECKOUT_PENDING" }]);
  });

  it("T14a: verified late payment with free capacity reacquires the window exactly once", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const { hold, checkout } = await holdAndCheckout(f);
    await q("update reservations set expires_at = now() - interval '1 second' where order_id = $1", [hold.orderId]);
    expect(await expireHold(hold.orderId)).toBe(true);
    expect((await orderState(hold.orderId))!.allocation_state).toBe("RELEASED");
    await settleMockTransaction(checkout.merchantReference, { outcome: "success" });
    const o = await verifyAttempt(checkout.merchantReference, SYSTEM, "poll");
    expect(o.commit).toBe("VERIFIED_REACQUIRED");
    expect(await orderState(hold.orderId)).toMatchObject({ payment_state: "VERIFIED", allocation_state: "ALLOCATED" });
    const c = await counters(f);
    expect(c.budgets[0]).toMatchObject({ held_portions: 0, allocated_portions: 2 });
    expect(c.slots[0]).toMatchObject({ held_units: 0, allocated_units: 2 });
  });

  it("T14b: verified late payment into a full window opens a paid-unallocated case and never double-sells", async () => {
    const f = await makeVendorFixture({ portions: 2, slotUnits: 2 });
    const { hold: late, checkout: lateCheckout } = await holdAndCheckout(f);
    await q("update reservations set expires_at = now() - interval '1 second' where order_id = $1", [late.orderId]);
    await expireHold(late.orderId);
    // Someone else takes the freed capacity and pays.
    const other = await makeUser("student2");
    const { checkout: otherCheckout } = await holdAndCheckout(f, other);
    await settleMockTransaction(otherCheckout.merchantReference, { outcome: "success" });
    expect((await verifyAttempt(otherCheckout.merchantReference, SYSTEM, "poll")).commit).toBe("VERIFIED_ALLOCATED");
    // Now the late payment arrives.
    await settleMockTransaction(lateCheckout.merchantReference, { outcome: "success" });
    const o = await verifyAttempt(lateCheckout.merchantReference, SYSTEM, "poll");
    expect(o.commit).toBe("VERIFIED_EXCEPTION");
    expect(await orderState(late.orderId)).toMatchObject({ payment_state: "VERIFIED", allocation_state: "EXCEPTION" });
    expect(await q("select id from support_cases where order_id = $1 and type = 'PAID_UNALLOCATED'", [late.orderId])).toHaveLength(1);
    expect(await q("select id from financial_entries where order_id = $1 and classification = 'PRIMARY'", [late.orderId])).toHaveLength(1);
    const c = await counters(f);
    expect(c.budgets[0]).toMatchObject({ held_portions: 0, allocated_portions: 2, total_portions: 2 });
    expect(c.slots[0]).toMatchObject({ held_units: 0, allocated_units: 2 });
  });

  it("T15: expiry racing verification ends in a valid allocation with non-negative counters", async () => {
    for (let i = 0; i < 4; i++) {
      const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
      const { hold, checkout } = await holdAndCheckout(f);
      await q("update reservations set expires_at = now() - interval '1 second' where order_id = $1", [hold.orderId]);
      await settleMockTransaction(checkout.merchantReference, { outcome: "success" });
      const [, o] = await Promise.all([expireHold(hold.orderId), verifyAttempt(checkout.merchantReference, SYSTEM, "poll")]);
      expect(["VERIFIED_ALLOCATED", "VERIFIED_REACQUIRED"]).toContain(o.commit);
      expect(await orderState(hold.orderId)).toMatchObject({ payment_state: "VERIFIED", allocation_state: "ALLOCATED" });
      const c = await counters(f);
      expect(c.budgets[0]).toMatchObject({ held_portions: 0, allocated_portions: 2 });
      expect(c.slots[0]).toMatchObject({ held_units: 0, allocated_units: 2 });
      expect(await q("select id from financial_entries where order_id = $1", [hold.orderId])).toHaveLength(1);
    }
  });

  it("T16: a stale failure after verified success does not downgrade anything", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const { hold, checkout } = await holdAndCheckout(f);
    await settleMockTransaction(checkout.merchantReference, { outcome: "success" });
    await verifyAttempt(checkout.merchantReference, SYSTEM, "poll");
    await settleMockTransaction(checkout.merchantReference, { outcome: "failed" }); // provider now (wrongly/late) says failed
    const o = await verifyAttempt(checkout.merchantReference, SYSTEM, "webhook");
    expect(o.attemptStatus).toBe("VERIFIED");
    expect(o.commit).toBe("ALREADY_VERIFIED");
    expect((await orderState(hold.orderId))!.payment_state).toBe("VERIFIED");
  });

  it("T17: two distinct successful attempts for one order record both; one allocation, one excess case", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const { hold, checkout: first } = await holdAndCheckout(f);
    await q("update payment_attempts set status = 'FAILED', provider_status = 'abandoned' where merchant_reference = $1", [first.merchantReference]);
    const second = await startCheckout(f.studentId, hold.orderId, key());
    expect(second.merchantReference).not.toBe(first.merchantReference);
    await settleMockTransaction(second.merchantReference, { outcome: "success" });
    await settleMockTransaction(first.merchantReference, { outcome: "success" });
    expect((await verifyAttempt(second.merchantReference, SYSTEM, "poll")).commit).toBe("VERIFIED_ALLOCATED");
    expect((await verifyAttempt(first.merchantReference, SYSTEM, "poll")).commit).toBe("EXCESS_PAYMENT");
    const entries = await q<{ classification: string }>("select classification from financial_entries where order_id = $1 order by classification", [hold.orderId]);
    expect(entries.map((e) => e.classification)).toEqual(["EXCESS", "PRIMARY"]);
    expect(await q("select id from support_cases where order_id = $1 and type = 'EXCESS_PAYMENT'", [hold.orderId])).toHaveLength(1);
    expect((await counters(f)).budgets[0]!.allocated_portions).toBe(2);
  });

  it("T33: a provider outage disables new checkout safely and leaves existing orders and pending attempts intact", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const { hold: paid, checkout: paidCheckout } = await holdAndCheckout(f);
    await settleMockTransaction(paidCheckout.merchantReference, { outcome: "success" });
    await verifyAttempt(paidCheckout.merchantReference, SYSTEM, "poll");
    const other = await makeUser("student2");
    const { hold: pendingHold, checkout: pending } = await holdAndCheckout(f, other, 1);

    setMockBehaviour({ outage: true });
    const third = await makeUser("student3");
    const hold3 = await createHold(third, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 1, menuVersion: 1 }] }, key());
    await expect(startCheckout(third, hold3.orderId, key())).rejects.toMatchObject({ code: "PROVIDER_UNAVAILABLE" });
    await expect(verifyAttempt(pending.merchantReference, SYSTEM, "poll")).rejects.toMatchObject({ code: "PROVIDER_UNAVAILABLE" });

    expect((await orderState(paid.orderId))!.payment_state).toBe("VERIFIED");
    expect((await orderState(pendingHold.orderId))!.payment_state).toBe("PENDING");
    expect((await one<{ status: string }>("select status from payment_attempts where merchant_reference = $1", [pending.merchantReference]))!.status).toBe("CHECKOUT_PENDING");
    expect((await orderState(hold3.orderId))!.allocation_state).toBe("HELD"); // reservation preserved for a retry
  });
});
