import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { applyTestEnv } from "./env";
import { makeUser, makeVendorFixture, resetDb, type VendorFixture } from "./fixtures";

applyTestEnv();
const { q, one, closePool } = await import("@/lib/db");
const { createHold } = await import("@/modules/reservations");
const { startCheckout } = await import("@/modules/payments/checkout");
const { verifyAttempt } = await import("@/modules/payments/verify");
const { settleMockTransaction } = await import("@/modules/payments/mock-provider");
const fulfilment = await import("@/modules/fulfilment");
const reviews = await import("@/modules/reviews");
const { listPublishedVendors } = await import("@/modules/catalog");

const key = () => randomBytes(8).toString("hex");
const SYSTEM = { type: "SYSTEM" as const, id: null };

async function paidOrder(f: VendorFixture, studentId = f.studentId) {
  const hold = await createHold(studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 1, menuVersion: 1 }] }, key());
  const checkout = await startCheckout(studentId, hold.orderId, key());
  await settleMockTransaction(checkout.merchantReference, { outcome: "success" });
  expect((await verifyAttempt(checkout.merchantReference, SYSTEM, "poll")).commit).toBe("VERIFIED_ALLOCATED");
  return hold.orderId;
}

async function collectedOrder(f: VendorFixture, studentId = f.studentId) {
  const orderId = await paidOrder(f, studentId);
  const v0 = (await one<{ version: number }>("select version from orders where id = $1", [orderId]))!.version;
  const prep = await fulfilment.markPreparing(f.kitchenStaffId, f.vendorId, orderId, v0);
  await fulfilment.markReady(f.kitchenStaffId, f.vendorId, orderId, prep.version);
  const token = await fulfilment.getCollectionToken(studentId, orderId);
  await fulfilment.redeemPickupCode(f.pickupStaffId, f.vendorId, token.manualCode, key());
  return orderId;
}

beforeAll(resetDb);
afterAll(closePool);

describe("order reviews", () => {
  it("only the student who collected an order can review it, and only once", async () => {
    const f = await makeVendorFixture({ portions: 10, slotUnits: 10 });

    const paidOnly = await paidOrder(f);
    await expect(reviews.submitReview(f.studentId, paidOnly, { rating: 5 })).rejects.toMatchObject({ code: "INVALID_TRANSITION" });

    const orderId = await collectedOrder(f);
    await expect(reviews.submitReview(await makeUser("intruder"), orderId, { rating: 1, comment: "not mine" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(reviews.submitReview(f.studentId, orderId, { rating: 0 })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(reviews.submitReview(f.studentId, orderId, { rating: 4.5 })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(reviews.submitReview(f.studentId, orderId, { rating: 5, comment: "x".repeat(501) })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    const review = await reviews.submitReview(f.studentId, orderId, { rating: 4, comment: "  Hot and on time.  " });
    expect(review).toMatchObject({ rating: 4, comment: "Hot and on time.", firstName: "Test", dishes: ["Test meal 1"] });
    await expect(reviews.submitReview(f.studentId, orderId, { rating: 1 })).rejects.toMatchObject({ code: "INVALID_TRANSITION" });

    const rows = await q<{ rating: number; vendor_id: string }>("select rating, vendor_id from order_reviews where order_id = $1", [orderId]);
    expect(rows).toEqual([{ rating: 4, vendor_id: f.vendorId }]);
    expect(await q("select id from audit_logs where action = 'order.review' and object_id = $1", [orderId])).toHaveLength(1);
    expect(await reviews.reviewForOrder(await makeUser("other"), orderId)).toBeNull();
  });

  it("a blank comment is stored as no comment; the kitchen's summary averages every review", async () => {
    const f = await makeVendorFixture({ portions: 10, slotUnits: 10 });
    const second = await makeUser("second");
    const a = await collectedOrder(f);
    const b = await collectedOrder(f, second);
    await reviews.submitReview(f.studentId, a, { rating: 5, comment: "   " });
    await reviews.submitReview(second, b, { rating: 2, comment: "Cold by the time I got it." });

    const { summary, reviews: list } = await reviews.vendorReviews(f.vendorId);
    expect(summary).toEqual({ average: 3.5, count: 2 });
    expect(list.map((r) => r.comment).sort()).toEqual(["Cold by the time I got it.", null].sort());
    expect(JSON.stringify(list)).not.toMatch(/@test\.invalid/);

    const card = (await listPublishedVendors()).find((v) => v.id === f.vendorId);
    expect(card?.rating).toEqual({ average: 3.5, count: 2 });
    const empty = await makeVendorFixture({ portions: 1, slotUnits: 1 });
    expect(await reviews.vendorReviews(empty.vendorId)).toEqual({ summary: null, reviews: [] });
  });
});
