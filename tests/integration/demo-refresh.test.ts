import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { makeVendorFixture, resetDb } from "./fixtures";

/**
 * Automatic sample-data freshness (cron, deploy and opportunistic runs) on a real PostgreSQL: it adds the coming days
 * and the planner fixture, and it never deletes or changes an existing order.
 */

const { q, one, closePool } = await import("@/lib/db");
const { localDateWAT, watToUtc } = await import("@/lib/time");
const { DEMO_ACCOUNTS, ensureSampleStaffAccess, seedDemo } = await import("@/modules/demo/seed");
const { latestPaidVendorId, listMemberships } = await import("@/lib/auth");
const { createHold } = await import("@/modules/reservations");
const { startCheckout } = await import("@/modules/payments/checkout");
const { settleMockTransaction } = await import("@/modules/payments/mock-provider");
const { verifyAttempt } = await import("@/modules/payments/verify");
const { refreshSampleData } = await import("@/modules/demo/refresh");

const addDays = (date: string, n: number) => localDateWAT(new Date(watToUtc(date, "12:00").getTime() + n * 86_400_000));
const snapshot = () =>
  q<{ id: string; payment_state: string; allocation_state: string; fulfillment_state: string; version: number; total_kobo: string; slot_id: string }>(
    "select id, payment_state, allocation_state, fulfillment_state, version, total_kobo::text, slot_id from orders order by id",
  );
const fixtureOrdersOn = async (date: string) =>
  (await one<{ n: number }>(
    `select count(*)::int as n from orders o join service_days d on d.id = o.service_day_id join vendors v on v.id = o.vendor_id
      where v.slug = 'riverside-rice-corner' and d.local_date = $1::date and o.payment_state = 'VERIFIED'`,
    [date],
  ))!.n;

describe("sample data refresh", () => {
  const today = localDateWAT();
  beforeAll(async () => {
    await resetDb();
    await seedDemo();
  }, 180_000);
  afterAll(async () => {
    await resetDb();
    await closePool();
  });

  it("on a freshly seeded tenant adds nothing and marks itself up to date", async () => {
    const before = await snapshot();
    const r = await refreshSampleData();
    expect(r).toMatchObject({ daysAdded: 0, fixtureOrders: 0 });
    expect(await snapshot()).toEqual(before);
    expect((await refreshSampleData()).reason).toBe("up to date");
  });

  it("days later, adds the missing days and the planner fixture without touching existing orders", async () => {
    const before = await snapshot();
    const later = addDays(today, 3);
    const now = watToUtc(later, "08:00");
    const r = await refreshSampleData(now);
    expect(r.fixtureDate).toBe(later);
    expect(r.ran).toBe(true);
    expect(r.fixtureOrders).toBe(9);

    // Every sample kitchen now has the fixture date and the two days after it, each with the template's windows.
    const vendors = await q<{ id: string }>("select id from vendors where is_demo");
    for (const d of [later, addDays(later, 1), addDays(later, 2)]) {
      const covered = await one<{ n: number }>("select count(distinct vendor_id)::int as n from service_days where local_date = $1::date", [d]);
      expect(covered!.n).toBe(vendors.length);
    }
    const windows = await q<{ n: number; local_date: string }>(
      `select count(*)::int as n, d.local_date::text from pickup_slots s join service_days d on d.id = s.service_day_id join vendors v on v.id = d.vendor_id
        where v.slug = 'riverside-rice-corner' group by d.local_date order by d.local_date`,
    );
    expect(new Set(windows.map((w) => w.n)).size).toBe(1); // 11:30–14:30 in 15-minute windows, every day alike

    // The TRD fixture: 24 paid jollof portions in the 12:15 window, one order ready.
    const jollof = await one<{ n: number }>(
      `select coalesce(sum(i.quantity), 0)::int as n from order_items i join orders o on o.id = i.order_id join pickup_slots s on s.id = o.slot_id
        where s.start_at = $1 and o.payment_state = 'VERIFIED' and o.allocation_state = 'ALLOCATED' and i.name_snapshot = 'Jollof rice & chicken'`,
      [watToUtc(later, "12:15")],
    );
    expect(jollof!.n).toBe(24);
    expect(await fixtureOrdersOn(later)).toBe(9);
    expect((await one<{ n: number }>("select count(*)::int as n from orders o join service_days d on d.id = o.service_day_id where d.local_date = $1::date and o.fulfillment_state = 'READY'", [later]))!.n).toBe(1);

    // Nothing that existed before changed or disappeared.
    const after = await snapshot();
    for (const o of before) expect(after.find((a) => a.id === o.id)).toEqual(o);
    expect(after.length).toBe(before.length + 9);

    // Running again is a no-op.
    expect((await refreshSampleData(now)).reason).toBe("up to date");
    expect((await snapshot()).length).toBe(after.length);
  }, 120_000);

  it("concurrent runs add the fixture once", async () => {
    const later = addDays(today, 7);
    const now = watToUtc(later, "08:00");
    const results = await Promise.all([refreshSampleData(now), refreshSampleData(now), refreshSampleData(now)]);
    expect(results.filter((r) => r.ran).length).toBeGreaterThanOrEqual(1);
    await refreshSampleData(now); // whichever runs were turned away, the job retries
    expect(await fixtureOrdersOn(later)).toBe(9);
    const dup = await one<{ n: number }>("select count(*)::int as n from (select vendor_id, local_date from service_days group by 1, 2 having count(*) > 1) x");
    expect(dup!.n).toBe(0);
  }, 120_000);

  it("gives the public sample staff accounts every sample kitchen, never a real one, and finds the kitchen paid most recently", async () => {
    const sampleKitchens = (await one<{ n: number }>("select count(*)::int as n from vendors where is_demo"))!.n;
    expect(sampleKitchens).toBeGreaterThan(2);
    for (const [account, role] of [[DEMO_ACCOUNTS.owner, "OWNER"], [DEMO_ACCOUNTS.kitchen, "KITCHEN"], [DEMO_ACCOUNTS.pickup, "PICKUP"]] as const) {
      const user = (await one<{ id: string }>("select id from users where lower(email) = lower($1)", [account.email]))!;
      const memberships = await listMemberships(user.id);
      expect(memberships).toHaveLength(sampleKitchens);
      expect(new Set(memberships.map((m) => m.role))).toEqual(new Set([role]));
    }

    // A second kitchen: paid most recently, then marked as a real (non-sample) kitchen.
    const other = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    const riverside = (await one<{ id: string }>("select id from vendors where slug = 'riverside-rice-corner'"))!.id;
    expect(await latestPaidVendorId([riverside, other.vendorId])).toBe(riverside);
    const hold = await createHold(other.studentId, { vendorId: other.vendorId, slotId: other.slotId, items: [{ menuItemId: other.itemIds[0], quantity: 1, menuVersion: 1 }] }, randomBytes(8).toString("hex"));
    const checkout = await startCheckout(other.studentId, hold.orderId, randomBytes(8).toString("hex"));
    await settleMockTransaction(checkout.merchantReference, { outcome: "success" });
    await verifyAttempt(checkout.merchantReference, { type: "SYSTEM", id: null }, "poll");
    expect(await latestPaidVendorId([riverside, other.vendorId])).toBe(other.vendorId);
    expect(await latestPaidVendorId([])).toBeNull();

    await q("update vendors set is_demo = false where id = $1", [other.vendorId]);
    expect(await ensureSampleStaffAccess()).toBe(0);
    const intruder = await one(
      "select 1 from vendor_memberships m join users u on u.id = m.user_id where m.vendor_id = $1 and u.email like '%@demo.cadenro.test'",
      [other.vendorId],
    );
    expect(intruder).toBeUndefined();
  }, 120_000);
});
