import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { applyTestEnv } from "./env";
import { counters, makeUser, makeVendorFixture, resetDb } from "./fixtures";

applyTestEnv();
const { q, one, closePool } = await import("@/lib/db");
const { createHold, expireHold, expireDueHolds, cancelUnpaidHold } = await import("@/modules/reservations");
const { DomainError } = await import("@/lib/errors");

const key = () => randomBytes(8).toString("hex");
const code = (e: unknown) => (e instanceof DomainError ? e.code : `not-domain-error:${String(e)}`);
const settle = <T>(p: Promise<T>) => p.then((v) => ({ ok: true as const, v }), (e) => ({ ok: false as const, e }));

beforeAll(resetDb);
afterAll(closePool);

describe("atomic capacity holds", () => {
  it("T03: two concurrent holds for the last portion → exactly one succeeds, counters stay valid", async () => {
    const f = await makeVendorFixture({ portions: 1, slotUnits: 10 });
    const other = await makeUser("student2");
    const body = { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 1, menuVersion: 1 }] };
    const [a, b] = await Promise.all([settle(createHold(f.studentId, body, key())), settle(createHold(other, body, key()))]);
    const results = [a, b];
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const failed = results.find((r) => !r.ok)!;
    expect(code((failed as { e: unknown }).e)).toBe("CAPACITY_CONFLICT");
    const c = await counters(f);
    expect(c.budgets[0]).toMatchObject({ held_portions: 1, allocated_portions: 0 });
    expect(c.slots[0]).toMatchObject({ held_units: 1, allocated_units: 0 });
    expect((await q("select id from orders")).length).toBe(1);
  });

  it("T04: two concurrent holds for the last slot unit across different meals → exactly one succeeds", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 1, items: 2 });
    const other = await makeUser("student2");
    const [a, b] = await Promise.all([
      settle(createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 1, menuVersion: 1 }] }, key())),
      settle(createHold(other, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[1], quantity: 1, menuVersion: 1 }] }, key())),
    ]);
    expect([a, b].filter((r) => r.ok)).toHaveLength(1);
    const c = await counters(f);
    expect(c.slots[0]).toMatchObject({ held_units: 1, allocated_units: 0 });
    expect(c.budgets.reduce((n, x) => n + x.held_portions, 0)).toBe(1);
  });

  it("T05: a multi-item hold that fails on the second item rolls back everything", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 10, items: 2 });
    await q("update portion_budgets set total_portions = 0 where id = $1", [f.budgetIds[1]]);
    await expect(
      createHold(
        f.studentId,
        {
          vendorId: f.vendorId,
          slotId: f.slotId,
          items: [
            { menuItemId: f.itemIds[0], quantity: 2, menuVersion: 1 },
            { menuItemId: f.itemIds[1], quantity: 1, menuVersion: 1 },
          ],
        },
        key(),
      ),
    ).rejects.toMatchObject({ code: "CAPACITY_CONFLICT" });
    const c = await counters(f);
    expect(c.budgets.every((b) => b.held_portions === 0 && b.allocated_portions === 0)).toBe(true);
    expect(c.slots[0]).toMatchObject({ held_units: 0 });
    expect(await q("select id from orders where vendor_id = $1", [f.vendorId])).toHaveLength(0);
    expect(await q("select id from order_items where vendor_id = $1", [f.vendorId])).toHaveLength(0);
  });

  it("T06: same idempotency key + same payload replays the same order; different payload conflicts; concurrent same key → one order", async () => {
    const f = await makeVendorFixture({ portions: 10, slotUnits: 10 });
    const k = key();
    const body = { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 1, menuVersion: 1 }] };
    const first = await createHold(f.studentId, body, k);
    const again = await createHold(f.studentId, body, k);
    expect(again.orderId).toBe(first.orderId);
    expect(again.replayed).toBe(true);
    await expect(createHold(f.studentId, { ...body, items: [{ ...body.items[0]!, quantity: 2 }] }, k)).rejects.toMatchObject({ code: "IDEMPOTENCY_CONFLICT" });

    const k2 = key();
    const [x, y] = await Promise.all([createHold(f.studentId, body, k2), createHold(f.studentId, body, k2)]);
    expect(x.orderId).toBe(y.orderId);
    expect(await q("select id from orders where student_id = $1", [f.studentId])).toHaveLength(2);
    expect((await counters(f)).budgets[0]!.held_portions).toBe(2);
  });

  it("T07: client-supplied prices and totals are ignored; the server computes every amount", async () => {
    const f = await makeVendorFixture({ portions: 10, slotUnits: 10, priceKobo: 120_000 });
    const r = await createHold(
      f.studentId,
      { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 3, menuVersion: 1, unitPriceKobo: "1" }], subtotalKobo: "1", totalKobo: "1" },
      key(),
    );
    expect(r.subtotalKobo).toBe("360000");
    expect(r.feeKobo).toBe("0");
    expect(r.totalKobo).toBe("360000");
    const row = await one<{ total_kobo: string }>("select total_kobo from orders where id = $1", [r.orderId]);
    expect(row!.total_kobo).toBe("360000");
  });

  it("rejects a stale menu version (price changed) and a window inside the lead time", async () => {
    const f = await makeVendorFixture({ portions: 10, slotUnits: 10 });
    await q("update menu_items set price_kobo = 200000, version = version + 1 where id = $1", [f.itemIds[0]]);
    await expect(createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 1, menuVersion: 1 }] }, key())).rejects.toMatchObject({
      code: "PRICE_CHANGED",
    });
    const soon = await makeVendorFixture({ portions: 10, slotUnits: 10, slotStartsInMinutes: 10, minLeadMinutes: 30 });
    await expect(createHold(soon.studentId, { vendorId: soon.vendorId, slotId: soon.slotId, items: [{ menuItemId: soon.itemIds[0], quantity: 1, menuVersion: 1 }] }, key())).rejects.toMatchObject({
      code: "CAPACITY_CONFLICT",
    });
  });

  it("T08: expiry releases exactly once, a repeated run is a no-op, and the DB clock decides", async () => {
    const f = await makeVendorFixture({ portions: 3, slotUnits: 3 });
    const r = await createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 2, menuVersion: 1 }] }, key());
    expect(await expireHold(r.orderId)).toBe(false); // not due yet
    await q("update reservations set expires_at = now() - interval '1 second' where order_id = $1", [r.orderId]);
    expect(await expireHold(r.orderId)).toBe(true);
    expect(await expireHold(r.orderId)).toBe(false);
    expect(await expireDueHolds()).toBe(0);
    const c = await counters(f);
    expect(c.budgets[0]).toMatchObject({ held_portions: 0, allocated_portions: 0 });
    expect(c.slots[0]).toMatchObject({ held_units: 0, allocated_units: 0 });
    const order = await one<{ allocation_state: string }>("select allocation_state from orders where id = $1", [r.orderId]);
    expect(order!.allocation_state).toBe("RELEASED");
    const events = await q("select * from order_status_events where order_id = $1 and to_state = 'RELEASED'", [r.orderId]);
    expect(events).toHaveLength(1);
  });

  it("a hold retries once after cleaning up expired holds that were blocking capacity", async () => {
    const f = await makeVendorFixture({ portions: 1, slotUnits: 1 });
    const blocker = await makeUser("blocker");
    const body = { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 1, menuVersion: 1 }] };
    const first = await createHold(blocker, body, key());
    await q("update reservations set expires_at = now() - interval '1 second' where order_id = $1", [first.orderId]);
    const second = await createHold(f.studentId, body, key());
    expect(second.orderId).not.toBe(first.orderId);
    expect((await counters(f)).budgets[0]!.held_portions).toBe(1);
  });

  it("a student can cancel an unpaid hold, which releases capacity; another student cannot", async () => {
    const f = await makeVendorFixture({ portions: 2, slotUnits: 2 });
    const r = await createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0], quantity: 2, menuVersion: 1 }] }, key());
    await expect(cancelUnpaidHold(await makeUser("intruder"), r.orderId)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await cancelUnpaidHold(f.studentId, r.orderId);
    expect((await counters(f)).budgets[0]!.held_portions).toBe(0);
    const o = await one<{ fulfillment_state: string; allocation_state: string }>("select fulfillment_state, allocation_state from orders where id = $1", [r.orderId]);
    expect(o).toMatchObject({ fulfillment_state: "CANCELLED", allocation_state: "RELEASED" });
  });
});
