import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { applyTestEnv } from "./env";
import { counters, makeUser, makeVendorFixture, resetDb, type VendorFixture } from "./fixtures";

/**
 * Events & catering on a real PostgreSQL: enquiry → conversation → versioned quotation → acceptance (a held order
 * checked by the planner) → the ordinary payment, verification, kitchen and pickup path. Payments use the labelled
 * mock provider, as in every other integration test.
 */
applyTestEnv();
const { q, one, closePool } = await import("@/lib/db");
const events = await import("@/modules/events");
const { startCheckout } = await import("@/modules/payments/checkout");
const { verifyAttempt } = await import("@/modules/payments/verify");
const { settleMockTransaction } = await import("@/modules/payments/mock-provider");
const { expireDueHolds } = await import("@/modules/reservations");
const { buildSnapshot } = await import("@/modules/planning");
const { dispatchOutbox } = await import("@/modules/jobs");
const fulfilment = await import("@/modules/fulfilment");
const { localDateWAT } = await import("@/lib/time");

const key = () => randomBytes(8).toString("hex");
const SYSTEM = { type: "SYSTEM" as const, id: null };
const settle = <T>(p: Promise<T>) => p.then((v) => ({ ok: true as const, v }), (e: unknown) => ({ ok: false as const, e }));

beforeEach(resetDb);
afterAll(closePool);

/** One stove, 15-minute batches of 12, a window two hours away: about 84 portions fit before it. */
async function kitchen(): Promise<VendorFixture> {
  return makeVendorFixture({ portions: 20, slotUnits: 10, items: 2, slots: 2, slotStartsInMinutes: 120, prepMinutes: 15, batchCapacity: 12, priceKobo: 180_000 });
}

async function enquiry(f: VendorFixture, customerId: string, guests = 40) {
  return events.createEventRequest(customerId, {
    vendorId: f.vendorId,
    title: "Departmental dinner",
    eventDate: localDateWAT(f.slotStart),
    guestCount: guests,
    notes: "Jollof and chicken for everyone, please.",
    items: [{ menuItemId: f.itemIds[0], quantity: guests }],
  });
}

async function quote(f: VendorFixture, requestId: string, quantity: number, unitPriceKobo = 160_000, slotId = f.slotIds[0]!) {
  return events.sendQuote(f.ownerId, f.vendorId, requestId, { slotId, items: [{ menuItemId: f.itemIds[0], quantity, unitPriceKobo }], terms: "Packaging included.", validHours: 48 });
}

async function pay(customerId: string, orderId: string) {
  const checkout = await startCheckout(customerId, orderId, key());
  await settleMockTransaction(checkout.merchantReference, { outcome: "success" });
  return { checkout, outcome: await verifyAttempt(checkout.merchantReference, SYSTEM, "poll") };
}

describe("events and catering", () => {
  it("only the latest quotation can be accepted, and accepting creates one held event order at the quoted price", async () => {
    const f = await kitchen();
    const customer = await makeUser("organiser");
    const req = await enquiry(f, customer);
    await events.postCustomerMessage(customer, req.id, { body: "Can you do 40 plates?" });
    await events.postKitchenMessage(f.ownerId, f.vendorId, req.id, { body: "Yes, at a discount." });

    const v1 = await quote(f, req.id, 40, 170_000);
    const v2 = await quote(f, req.id, 40, 160_000);
    expect(v2.version).toBe(2);
    await expect(events.acceptQuote(customer, req.id, v1.quoteId, key())).rejects.toMatchObject({ code: "STALE_VERSION" });

    const before = await counters(f);
    const k = key();
    const accepted = await events.acceptQuote(customer, req.id, v2.quoteId, k);
    const order = (await one<{ kind: string; total_kobo: string; allocation_state: string; payment_state: string; event_request_id: string }>(
      "select kind, total_kobo, allocation_state, payment_state, event_request_id from orders where id = $1",
      [accepted.orderId],
    ))!;
    expect(order).toMatchObject({ kind: "EVENT", total_kobo: String(40 * 160_000), allocation_state: "HELD", payment_state: "UNPAID", event_request_id: req.id });
    // An event uses the kitchen's time, not the students' pickup places or daily portions.
    expect(await counters(f)).toEqual(before);

    // Retrying (same key or a new one) never makes a second order.
    expect((await events.acceptQuote(customer, req.id, v2.quoteId, k)).orderId).toBe(accepted.orderId);
    expect((await events.acceptQuote(customer, req.id, v2.quoteId, key())).orderId).toBe(accepted.orderId);
    expect((await one<{ n: number }>("select count(*)::int as n from orders where event_request_id = $1", [req.id]))!.n).toBe(1);

    const detail = (await events.getEventForCustomer(customer, req.id))!;
    expect(detail.status).toBe("AWAITING_PAYMENT");
    expect(detail.history.map((h) => h.status)).toEqual(["SUPERSEDED"]);
    expect(detail.messages.filter((m) => m.side !== "SYSTEM").map((m) => m.body)).toEqual(["Jollof and chicken for everyone, please.", "Can you do 40 plates?", "Yes, at a discount."]);
    // The kitchen cannot send a new version while the customer is paying.
    await expect(quote(f, req.id, 40, 150_000)).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
  });

  it("payment through the ordinary checkout confirms the booking; the planner, kitchen and pickup code handle it like any order", async () => {
    const f = await kitchen();
    const customer = await makeUser("organiser");
    const req = await enquiry(f, customer);
    const v1 = await quote(f, req.id, 40);
    const { orderId } = await events.acceptQuote(customer, req.id, v1.quoteId, key());

    const { outcome } = await pay(customer, orderId);
    expect(outcome.commit).toBe("VERIFIED_ALLOCATED");
    const ledger = await q<{ amount_kobo: string; classification: string }>("select amount_kobo, classification from financial_entries where order_id = $1", [orderId]);
    expect(ledger).toEqual([{ amount_kobo: String(40 * 160_000), classification: "PRIMARY" }]);

    const snapshot = await buildSnapshot(f.vendorId, f.serviceDayId);
    expect(snapshot.lines.filter((l) => l.orderId === orderId).reduce((n, l) => n + l.quantity, 0)).toBe(40);

    await dispatchOutbox();
    let detail = (await events.getEventForCustomer(customer, req.id))!;
    expect(detail.status).toBe("CONFIRMED");
    expect(detail.messages.some((m) => m.side === "SYSTEM" && m.body.startsWith("Payment of ₦64,000 verified with Novac"))).toBe(true);
    await expect(quote(f, req.id, 40, 150_000)).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
    await expect(events.cancelEventRequest(customer, req.id)).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
    await expect(events.declineEventRequest(f.ownerId, f.vendorId, req.id, {})).rejects.toMatchObject({ code: "INVALID_TRANSITION" });

    const v = (await one<{ version: number }>("select version from orders where id = $1", [orderId]))!.version;
    const prep = await fulfilment.markPreparing(f.kitchenStaffId, f.vendorId, orderId, v);
    await fulfilment.markReady(f.kitchenStaffId, f.vendorId, orderId, prep.version);
    const token = await fulfilment.getCollectionToken(customer, orderId);
    await fulfilment.redeemPickupCode(f.pickupStaffId, f.vendorId, token.manualCode, key());
    await expect(fulfilment.redeemPickupCode(f.pickupStaffId, f.vendorId, token.manualCode, key())).rejects.toMatchObject({ code: "ALREADY_COLLECTED" });
    detail = (await events.getEventForCustomer(customer, req.id))!;
    expect(detail.status).toBe("COMPLETED");
  });

  it("the kitchen cannot send a quotation it cannot cook in time, and is told why", async () => {
    const f = await kitchen();
    const customer = await makeUser("organiser");
    const req = await enquiry(f, customer, 100);
    const body = { slotId: f.slotIds[0], items: [{ menuItemId: f.itemIds[0], quantity: 100, unitPriceKobo: 150_000 }] };
    const preview = await events.previewQuote(f.ownerId, f.vendorId, req.id, body);
    expect(preview.fit.fits).toBe(false);
    expect(preview.fit.problems[0]).toMatch(/Not enough station time|cannot be prepared/);
    await expect(events.sendQuote(f.ownerId, f.vendorId, req.id, body)).rejects.toMatchObject({ code: "CAPACITY_CONFLICT" });

    const ok = await events.previewQuote(f.ownerId, f.vendorId, req.id, { ...body, items: [{ ...body.items[0]!, quantity: 60 }] });
    expect(ok.fit.fits).toBe(true);
    expect(ok.fit.batches.reduce((n, b) => n + b.quantity, 0)).toBe(60);
    expect(ok.totalKobo).toBe(String(60 * 150_000));
  });

  it("two organisers accepting events that only fit one at a time: exactly one gets the kitchen's time", async () => {
    const f = await kitchen();
    const a = await makeUser("organiser-a");
    const b = await makeUser("organiser-b");
    const ra = await enquiry(f, a, 60);
    const rb = await enquiry(f, b, 60);
    // Each fits alone (60 portions = five 15-minute batches); together they need ten, and there is time for seven.
    const qa = await quote(f, ra.id, 60);
    const qb = await quote(f, rb.id, 60);
    const results = await Promise.all([settle(events.acceptQuote(a, ra.id, qa.quoteId, key())), settle(events.acceptQuote(b, rb.id, qb.quoteId, key()))]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const failed = results.find((r) => !r.ok)!;
    expect(failed.ok ? null : failed.e).toMatchObject({ code: "CAPACITY_CONFLICT" });
    expect((await one<{ n: number }>("select count(*)::int as n from orders where kind = 'EVENT' and allocation_state = 'HELD'"))!.n).toBe(1);
  });

  it("a lapsed hold frees the kitchen's time and the quotation can be accepted again", async () => {
    const f = await kitchen();
    const customer = await makeUser("organiser");
    const req = await enquiry(f, customer, 60);
    const v1 = await quote(f, req.id, 60);
    const first = await events.acceptQuote(customer, req.id, v1.quoteId, key());
    await q("update reservations set expires_at = now() - interval '1 second' where order_id = $1", [first.orderId]);
    expect(await expireDueHolds()).toBe(1);
    expect((await events.getEventForCustomer(customer, req.id))!.status).toBe("QUOTED");

    // Another organiser can now take that time; the first one's quotation then no longer fits.
    const other = await makeUser("organiser-b");
    const req2 = await enquiry(f, other, 60);
    const taken = await events.acceptQuote(other, req2.id, (await quote(f, req2.id, 60)).quoteId, key());
    await expect(events.acceptQuote(customer, req.id, v1.quoteId, key())).rejects.toMatchObject({ code: "CAPACITY_CONFLICT" });

    // Once that hold lapses too, the first organiser can accept again: a new order, never the lapsed one.
    await q("update reservations set expires_at = now() - interval '1 second' where order_id = $1", [taken.orderId]);
    await expireDueHolds();
    const second = await events.acceptQuote(customer, req.id, v1.quoteId, key());
    expect(second.orderId).not.toBe(first.orderId);
  });

  it("a payment that lands after the hold lapsed is allocated only if the kitchen can still fit the event", async () => {
    const f = await kitchen();
    const a = await makeUser("organiser-a");
    const ra = await enquiry(f, a, 60);
    const qa = await quote(f, ra.id, 60);
    const accA = await events.acceptQuote(a, ra.id, qa.quoteId, key());
    const checkoutA = await startCheckout(a, accA.orderId, key());
    await q("update reservations set expires_at = now() - interval '1 second' where order_id = $1", [accA.orderId]);
    await expireDueHolds();

    // The time goes to someone else before organiser A's payment is confirmed.
    const b = await makeUser("organiser-b");
    const rb = await enquiry(f, b, 60);
    await events.acceptQuote(b, rb.id, (await quote(f, rb.id, 60)).quoteId, key());

    await settleMockTransaction(checkoutA.merchantReference, { outcome: "success" });
    const late = await verifyAttempt(checkoutA.merchantReference, SYSTEM, "poll");
    expect(late.commit).toBe("VERIFIED_EXCEPTION");
    const caseRow = await one<{ type: string; summary: string }>("select type, summary from support_cases where order_id = $1", [accA.orderId]);
    expect(caseRow).toMatchObject({ type: "PAID_UNALLOCATED" });
    expect(caseRow!.summary).toMatch(/kitchen can no longer fit it/);
    expect((await events.getEventForCustomer(a, ra.id))!.status).toBe("NEEDS_ATTENTION");
  });

  it("a late payment is allocated when the kitchen still has the time", async () => {
    const f = await kitchen();
    const a = await makeUser("organiser");
    const ra = await enquiry(f, a, 40);
    const acc = await events.acceptQuote(a, ra.id, (await quote(f, ra.id, 40)).quoteId, key());
    const checkout = await startCheckout(a, acc.orderId, key());
    await q("update reservations set expires_at = now() - interval '1 second' where order_id = $1", [acc.orderId]);
    await expireDueHolds();
    await settleMockTransaction(checkout.merchantReference, { outcome: "success" });
    expect((await verifyAttempt(checkout.merchantReference, SYSTEM, "poll")).commit).toBe("VERIFIED_REACQUIRED");
  });

  it("expired quotations and asked-to-change versions cannot be accepted", async () => {
    const f = await kitchen();
    const customer = await makeUser("organiser");
    const req = await enquiry(f, customer);
    const v1 = await quote(f, req.id, 40);
    await events.requestQuoteChanges(customer, req.id, v1.quoteId, { body: "Could you add moi moi?" });
    await expect(events.acceptQuote(customer, req.id, v1.quoteId, key())).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
    expect((await events.getEventForVendor(f.ownerId, f.vendorId, req.id))!.status).toBe("CHANGES_REQUESTED");

    const v2 = await quote(f, req.id, 40);
    await q("update event_quotes set expires_at = now() - interval '1 minute' where id = $1", [v2.quoteId]);
    expect((await events.getEventForCustomer(customer, req.id))!.status).toBe("QUOTE_EXPIRED");
    await expect(events.acceptQuote(customer, req.id, v2.quoteId, key())).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
  });

  it("nobody else can read or act on an enquiry, and only owners and managers can quote", async () => {
    const f = await kitchen();
    const other = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const customer = await makeUser("organiser");
    const stranger = await makeUser("stranger");
    const req = await enquiry(f, customer);
    const v1 = await quote(f, req.id, 40);

    expect(await events.getEventForCustomer(stranger, req.id)).toBeNull();
    await expect(events.postCustomerMessage(stranger, req.id, { body: "hi" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(events.acceptQuote(stranger, req.id, v1.quoteId, key())).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(events.cancelEventRequest(stranger, req.id)).rejects.toMatchObject({ code: "NOT_FOUND" });

    // Another kitchen's owner: no access through their own kitchen, and no role in this one.
    expect(await events.getEventForVendor(other.ownerId, other.vendorId, req.id)).toBeNull();
    await expect(events.getEventForVendor(other.ownerId, f.vendorId, req.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(events.sendQuote(other.ownerId, other.vendorId, req.id, { slotId: other.slotId, items: [{ menuItemId: other.itemIds[0], quantity: 10, unitPriceKobo: 100_000 }] })).rejects.toMatchObject({ code: "NOT_FOUND" });
    // A quotation may only use this kitchen's own windows and dishes.
    const req2 = await enquiry(f, customer, 20);
    await expect(events.sendQuote(f.ownerId, f.vendorId, req2.id, { slotId: other.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 10, unitPriceKobo: 100_000 }] })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(events.sendQuote(f.ownerId, f.vendorId, req2.id, { slotId: f.slotId, items: [{ menuItemId: other.itemIds[0], quantity: 10, unitPriceKobo: 100_000 }] })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    // Kitchen and pickup staff run the day; quoting and pricing is for owners and managers.
    await expect(events.sendQuote(f.kitchenStaffId, f.vendorId, req.id, {})).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(events.listVendorEvents(f.pickupStaffId, f.vendorId)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(events.sendQuote(customer, f.vendorId, req.id, {})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("cancelling before payment releases an accepted hold and closes the enquiry", async () => {
    const f = await kitchen();
    const customer = await makeUser("organiser");
    const req = await enquiry(f, customer);
    const acc = await events.acceptQuote(customer, req.id, (await quote(f, req.id, 40)).quoteId, key());
    await events.cancelEventRequest(customer, req.id);
    const o = (await one<{ allocation_state: string; fulfillment_state: string }>("select allocation_state, fulfillment_state from orders where id = $1", [acc.orderId]))!;
    expect(o).toEqual({ allocation_state: "RELEASED", fulfillment_state: "CANCELLED" });
    const detail = (await events.getEventForCustomer(customer, req.id))!;
    expect(detail.status).toBe("CANCELLED");
    await expect(events.postCustomerMessage(customer, req.id, { body: "wait" })).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
  });
});
