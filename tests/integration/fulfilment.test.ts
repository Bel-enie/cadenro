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
const { dispatchOutbox, failNextOutboxHandlers } = await import("@/modules/jobs");
const { DomainError } = await import("@/lib/errors");

const key = () => randomBytes(8).toString("hex");
const SYSTEM = { type: "SYSTEM" as const, id: null };
const settle = <T>(p: Promise<T>) => p.then((v) => ({ ok: true as const, v }), (e: unknown) => ({ ok: false as const, e }));

async function paidOrder(f: VendorFixture, studentId = f.studentId, quantity = 1) {
  const hold = await createHold(studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity, menuVersion: 1 }] }, key());
  const checkout = await startCheckout(studentId, hold.orderId, key());
  await settleMockTransaction(checkout.merchantReference, { outcome: "success" });
  const o = await verifyAttempt(checkout.merchantReference, SYSTEM, "poll");
  expect(o.commit).toBe("VERIFIED_ALLOCATED");
  const order = (await one<{ version: number }>("select version from orders where id = $1", [hold.orderId]))!;
  return { orderId: hold.orderId, version: order.version, ref: hold.publicReference };
}

async function readyOrder(f: VendorFixture, studentId = f.studentId) {
  const o = await paidOrder(f, studentId);
  const prep = await fulfilment.markPreparing(f.kitchenStaffId, f.vendorId, o.orderId, o.version);
  const ready = await fulfilment.markReady(f.kitchenStaffId, f.vendorId, o.orderId, prep.version);
  return { orderId: o.orderId, version: ready.version };
}

beforeAll(resetDb);
afterAll(closePool);

describe("kitchen transitions", () => {
  it("T18: kitchen cannot start unpaid orders; ready requires preparing; roles and versions are enforced", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const held = await createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 1, menuVersion: 1 }] }, key());
    await expect(fulfilment.markPreparing(f.kitchenStaffId, f.vendorId, held.orderId, held.version)).rejects.toMatchObject({ code: "INVALID_TRANSITION" });

    const paid = await paidOrder(f);
    await expect(fulfilment.markReady(f.kitchenStaffId, f.vendorId, paid.orderId, paid.version)).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
    await expect(fulfilment.markPreparing(f.pickupStaffId, f.vendorId, paid.orderId, paid.version)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(fulfilment.markPreparing(f.kitchenStaffId, f.vendorId, paid.orderId, paid.version + 7)).rejects.toMatchObject({ code: "STALE_VERSION" });

    const other = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    await expect(fulfilment.markPreparing(other.kitchenStaffId, other.vendorId, paid.orderId, paid.version)).rejects.toMatchObject({ code: "NOT_FOUND" });

    const prep = await fulfilment.markPreparing(f.kitchenStaffId, f.vendorId, paid.orderId, paid.version);
    expect(prep.fulfillment_state).toBe("PREPARING");
    const ready = await fulfilment.markReady(f.kitchenStaffId, f.vendorId, paid.orderId, prep.version);
    expect(ready.fulfillment_state).toBe("READY");
    expect(await q("select id from notifications where order_id = $1 and type = 'order.ready'", [paid.orderId])).toHaveLength(1);
    expect(await q("select id from collection_tokens where order_id = $1 and revoked_at is null", [paid.orderId])).toHaveLength(1);
  });
});

describe("collection tokens and handover", () => {
  it("T19: the owner gets a QR + manual code; the right vendor's pickup staff can preview; the wrong vendor cannot", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const other = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const { orderId } = await readyOrder(f);
    await expect(fulfilment.getCollectionToken(await makeUser("intruder"), orderId)).rejects.toMatchObject({ code: "NOT_FOUND" });
    const token = await fulfilment.getCollectionToken(f.studentId, orderId);
    expect(token.qrPayload.split(".")).toHaveLength(4);
    expect(token.manualCode).toMatch(/^[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/);

    const previewQr = await fulfilment.validatePickupCode(f.pickupStaffId, f.vendorId, token.qrPayload);
    expect(previewQr.orderId).toBe(orderId);
    expect(previewQr.items).toEqual([{ name: "Test meal 1", quantity: 1 }]);
    const previewManual = await fulfilment.validatePickupCode(f.pickupStaffId, f.vendorId, token.manualCode.toLowerCase());
    expect(previewManual.orderId).toBe(orderId);

    await expect(fulfilment.validatePickupCode(other.pickupStaffId, other.vendorId, token.qrPayload)).rejects.toMatchObject({ code: "TOKEN_INVALID" });
    await expect(fulfilment.validatePickupCode(f.kitchenStaffId, f.vendorId, token.qrPayload)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await q("select id from collection_events where vendor_id = $1 and result = 'WRONG_VENDOR'", [other.vendorId])).toHaveLength(1);
  });

  it("T20: two concurrent redemptions → one handover; replay with the same key returns the same result", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const { orderId } = await readyOrder(f);
    const token = await fulfilment.getCollectionToken(f.studentId, orderId);
    const k1 = key();
    const [a, b] = await Promise.all([
      settle(fulfilment.redeemPickupCode(f.pickupStaffId, f.vendorId, token.qrPayload, k1)),
      settle(fulfilment.redeemPickupCode(f.ownerId, f.vendorId, token.manualCode, key())),
    ]);
    const results = [a, b];
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const failed = results.find((r) => !r.ok) as { e: unknown };
    expect(failed.e).toBeInstanceOf(DomainError);
    expect((failed.e as InstanceType<typeof DomainError>).code).toBe("ALREADY_COLLECTED");
    expect(await q("select id from collection_events where order_id = $1 and result = 'SUCCESS'", [orderId])).toHaveLength(1);
    const o = await one<{ fulfillment_state: string; collected_at: Date | null }>("select fulfillment_state, collected_at from orders where id = $1", [orderId]);
    expect(o!.fulfillment_state).toBe("COLLECTED");
    expect(o!.collected_at).not.toBeNull();

    if (a.ok) {
      const replay = await fulfilment.redeemPickupCode(f.pickupStaffId, f.vendorId, token.qrPayload, k1);
      expect(replay.replayed).toBe(true);
      expect(replay.orderId).toBe(orderId);
    }
    await expect(fulfilment.redeemPickupCode(f.pickupStaffId, f.vendorId, token.qrPayload, key())).rejects.toMatchObject({ code: "ALREADY_COLLECTED" });
  });

  it("T21: rotation revokes the old code, tampering and expiry are rejected, and guessing is rate limited", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const { orderId } = await readyOrder(f);
    const first = await fulfilment.getCollectionToken(f.studentId, orderId);
    await fulfilment.rotateCollectionToken(f.studentId, orderId);
    const second = await fulfilment.getCollectionToken(f.studentId, orderId);
    expect(second.qrPayload).not.toBe(first.qrPayload);
    await expect(fulfilment.validatePickupCode(f.pickupStaffId, f.vendorId, first.qrPayload)).rejects.toMatchObject({ code: "TOKEN_INVALID" });
    await expect(fulfilment.validatePickupCode(f.pickupStaffId, f.vendorId, first.manualCode)).rejects.toMatchObject({ code: "TOKEN_INVALID" });
    expect((await fulfilment.validatePickupCode(f.pickupStaffId, f.vendorId, second.qrPayload)).orderId).toBe(orderId);

    const [id, exp, kv, sig] = second.qrPayload.split(".") as [string, string, string, string];
    await expect(fulfilment.validatePickupCode(f.pickupStaffId, f.vendorId, `${id}.${Number(exp) + 60_000}.${kv}.${sig}`)).rejects.toMatchObject({ code: "TOKEN_INVALID" });
    await expect(fulfilment.validatePickupCode(f.pickupStaffId, f.vendorId, `${id}.${exp}.${kv}.${sig.slice(0, -1)}${sig.endsWith("A") ? "B" : "A"}`)).rejects.toMatchObject({ code: "TOKEN_INVALID" });

    // Expired token: the staff scan is refused and the student transparently gets a fresh one.
    await q("update collection_tokens set issued_at = now() - interval '2 hours', expires_at = now() - interval '1 minute' where order_id = $1 and revoked_at is null", [orderId]);
    await expect(fulfilment.validatePickupCode(f.pickupStaffId, f.vendorId, second.manualCode)).rejects.toMatchObject({ code: "TOKEN_EXPIRED" });
    const third = await fulfilment.getCollectionToken(f.studentId, orderId);
    expect(new Date(third.expiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(third.qrPayload).not.toBe(second.qrPayload);

    // Guessing: a brand-new staff member burns through the per-staff scan limit.
    const guesser = await makeUser("guesser");
    await q("insert into vendor_memberships (vendor_id, user_id, role) values ($1, $2, 'PICKUP')", [f.vendorId, guesser]);
    let limited = false;
    for (let i = 0; i < 35 && !limited; i++) {
      try {
        await fulfilment.validatePickupCode(guesser, f.vendorId, "ABCDE-FGHJK");
      } catch (err) {
        if ((err as InstanceType<typeof DomainError>).code === "RATE_LIMITED") limited = true;
        else expect((err as InstanceType<typeof DomainError>).code).toBe("TOKEN_INVALID");
      }
    }
    expect(limited).toBe(true);
  });

  it("T38: a ready order past its window + grace becomes NO_SHOW, stays paid, and cannot be redeemed", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const { orderId } = await readyOrder(f);
    const token = await fulfilment.getCollectionToken(f.studentId, orderId);
    await q("update orders set promised_start = now() - interval '2 hours', promised_end = now() - interval '1 hour' where id = $1", [orderId]);
    await q("update vendors set grace_minutes = 0 where id = $1", [f.vendorId]);
    expect(await fulfilment.flagNoShows()).toBe(1);
    expect(await fulfilment.flagNoShows()).toBe(0);
    const o = await one<{ fulfillment_state: string; payment_state: string; allocation_state: string }>("select fulfillment_state, payment_state, allocation_state from orders where id = $1", [orderId]);
    expect(o).toEqual({ fulfillment_state: "NO_SHOW", payment_state: "VERIFIED", allocation_state: "ALLOCATED" });
    expect(await q("select id from support_cases where order_id = $1 and type = 'NO_SHOW'", [orderId])).toHaveLength(1);
    await expect(fulfilment.redeemPickupCode(f.pickupStaffId, f.vendorId, token.qrPayload, key())).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
  });
});

describe("outbox", () => {
  it("T30: a crashing handler is retried without duplicating vendor notifications", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    await q("update outbox_events set state = 'DONE'"); // ignore events from earlier tests
    const { orderId } = await paidOrder(f);
    const pending = await q<{ event_type: string }>("select event_type from outbox_events where aggregate_id = $1 and state = 'PENDING' order by created_at", [orderId]);
    expect(pending.map((p) => p.event_type)).toEqual(["order.held", "order.paid"]);

    failNextOutboxHandlers(1);
    const first = await dispatchOutbox();
    expect(first.failed).toBe(1);
    expect(first.processed).toBe(1);
    await q("update outbox_events set available_at = now() where aggregate_id = $1 and state = 'PENDING'", [orderId]);
    const second = await dispatchOutbox();
    expect(second.processed).toBe(1);
    expect(second.failed).toBe(0);

    const vendorNotes = () => q("select id from notifications where order_id = $1 and type = 'vendor.order_paid'", [orderId]);
    expect(await vendorNotes()).toHaveLength(2); // owner + kitchen staff (pickup role is not notified)

    // At-least-once delivery: redelivering the same event must not create duplicates.
    await q("update outbox_events set state = 'PENDING', available_at = now(), processed_at = null where aggregate_id = $1 and event_type = 'order.paid'", [orderId]);
    await dispatchOutbox();
    expect(await vendorNotes()).toHaveLength(2);
    expect(await q("select id from outbox_events where aggregate_id = $1 and state <> 'DONE'", [orderId])).toHaveLength(0);
  });
});
