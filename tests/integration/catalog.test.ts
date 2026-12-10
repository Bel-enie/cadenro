import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { applyTestEnv } from "./env";
import { makeVendorFixture, resetDb } from "./fixtures";

applyTestEnv();
const { q, one, closePool } = await import("@/lib/db");
const catalog = await import("@/modules/catalog");
const { createHold } = await import("@/modules/reservations");
const { localDateWAT } = await import("@/lib/time");

const key = () => randomBytes(8).toString("hex");

beforeAll(resetDb);
afterAll(closePool);

describe("catalog reads (public storefront)", () => {
  it("lists published vendors with the next bookable window and minimum price; hidden vendors are excluded", async () => {
    const f = await makeVendorFixture({ portions: 7, slotUnits: 9, items: 2, slots: 3, priceKobo: 120_000 });
    const pending = await makeVendorFixture({ portions: 1, slotUnits: 1, approved: false });
    const cards = await catalog.listPublishedVendors();
    const card = cards.find((c) => c.id === f.vendorId);
    expect(card).toBeDefined();
    expect(card!.slug).toBe(f.slug);
    expect(card!.itemCount).toBe(2);
    expect(card!.minPriceKobo).toBe("120000");
    expect(card!.isDemo).toBe(true);
    expect(card!.nextWindow).toMatchObject({ availableUnits: 9, start: f.slotStart.toISOString() });
    expect(cards.find((c) => c.id === pending.vendorId)).toBeUndefined();
  });

  it("returns a vendor by slug with upcoming days, slots, budgets and bookability; unknown slug → null", async () => {
    const f = await makeVendorFixture({ portions: 4, slotUnits: 6, items: 2, slots: 2 });
    const v = await catalog.getVendorBySlug(f.slug);
    expect(v).not.toBeNull();
    expect(v!.items.map((i) => i.id).sort()).toEqual([...f.itemIds].sort());
    expect(v!.days).toHaveLength(1);
    const day = v!.days[0]!;
    expect(day.slots.map((s) => s.id).sort()).toEqual([...f.slotIds].sort());
    expect(day.slots.every((s) => s.bookable && s.availableUnits === 6)).toBe(true);
    expect(day.budgets.map((b) => b.availablePortions)).toEqual([4, 4]);
    expect(await catalog.getVendorBySlug("no-such-vendor")).toBeNull();
  });

  it("a window inside the vendor's lead time is shown but not bookable", async () => {
    const f = await makeVendorFixture({ portions: 2, slotUnits: 2, slotStartsInMinutes: 10, minLeadMinutes: 30 });
    const v = await catalog.getVendorBySlug(f.slug);
    expect(v!.days[0]!.slots[0]).toMatchObject({ bookable: false, availableUnits: 2 });
  });
});

describe("T22: menu versioning", () => {
  it("editing price bumps the version; a cart holding the old version is re-quoted (PRICE_CHANGED) and the new version books at the new price", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5, priceKobo: 100_000 });
    const admin = await catalog.getVendorAdmin(f.vendorId);
    const item = admin!.items.find((i) => i.id === f.itemIds[0])!;
    expect(item.version).toBe(1);

    const updated = await catalog.updateMenuItem(f.ownerId, f.vendorId, item.id, item.version, {
      name: item.name,
      description: item.description,
      category: item.category,
      allergenNote: item.allergenNote,
      priceKobo: "125000",
      prepMinutes: item.prepMinutes,
      batchCapacity: item.batchCapacity,
      stationId: item.stationId,
      active: true,
    });
    expect(updated.version).toBe(2);
    expect(updated.priceKobo).toBe("125000");

    await expect(createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: item.id, quantity: 1, menuVersion: 1 }] }, key())).rejects.toMatchObject({ code: "PRICE_CHANGED" });
    const hold = await createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: item.id, quantity: 2, menuVersion: 2 }] }, key());
    expect(hold.subtotalKobo).toBe("250000");
    const line = await one<{ unit_price_kobo: string; menu_version: number }>("select unit_price_kobo, menu_version from order_items where order_id = $1", [hold.orderId]);
    expect(line).toMatchObject({ unit_price_kobo: "125000", menu_version: 2 });

    // Stale edit (wrong expected version) is refused.
    await expect(catalog.updateMenuItem(f.ownerId, f.vendorId, item.id, 1, { name: item.name, priceKobo: "1", prepMinutes: 1, batchCapacity: 1 })).rejects.toMatchObject({ code: "STALE_VERSION" });
  });

  it("kitchen staff cannot edit the menu; an owner of another vendor cannot either (cross-tenant)", async () => {
    const f = await makeVendorFixture({ portions: 1, slotUnits: 1 });
    const other = await makeVendorFixture({ portions: 1, slotUnits: 1 });
    const input = { name: "Hacked", priceKobo: "1", prepMinutes: 1, batchCapacity: 1 };
    await expect(catalog.updateMenuItem(f.kitchenStaffId, f.vendorId, f.itemIds[0]!, 1, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(catalog.updateMenuItem(other.ownerId, f.vendorId, f.itemIds[0]!, 1, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const row = await one<{ name: string; version: number }>("select name, version from menu_items where id = $1", [f.itemIds[0]]);
    expect(row).toMatchObject({ name: "Test meal 1", version: 1 });
  });
});

describe("T23: capacity edits never undercut commitments", () => {
  it("slot capacity cannot drop below held + allocated units, and a window with commitments cannot be closed", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    await createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0]!, quantity: 2, menuVersion: 1 }] }, key());
    await expect(catalog.updateSlotCapacity(f.ownerId, f.vendorId, f.slotId, 1)).rejects.toMatchObject({ code: "CAPACITY_CONFLICT", details: { committed: 2 } });
    await expect(catalog.updateSlotCapacity(f.ownerId, f.vendorId, f.slotId, 5, false)).rejects.toMatchObject({ code: "CAPACITY_CONFLICT" });
    const ok = await catalog.updateSlotCapacity(f.ownerId, f.vendorId, f.slotId, 2);
    expect(ok).toMatchObject({ totalUnits: 2, heldUnits: 2, availableUnits: 0 });
    const slot = await one<{ total_units: number }>("select total_units from pickup_slots where id = $1", [f.slotId]);
    expect(slot!.total_units).toBe(2);
  });

  it("portion budgets follow the same rule and non-managers are refused", async () => {
    const f = await makeVendorFixture({ portions: 5, slotUnits: 5 });
    await createHold(f.studentId, { vendorId: f.vendorId, slotId: f.slotId, items: [{ menuItemId: f.itemIds[0]!, quantity: 3, menuVersion: 1 }] }, key());
    await expect(catalog.updatePortionBudget(f.ownerId, f.vendorId, f.budgetIds[0]!, 2)).rejects.toMatchObject({ code: "CAPACITY_CONFLICT", details: { committed: 3 } });
    await expect(catalog.updatePortionBudget(f.pickupStaffId, f.vendorId, f.budgetIds[0]!, 10)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await catalog.updatePortionBudget(f.ownerId, f.vendorId, f.budgetIds[0]!, 3);
    const b = await one<{ total_portions: number }>("select total_portions from portion_budgets where id = $1", [f.budgetIds[0]]);
    expect(b!.total_portions).toBe(3);
  });

  it("a manager of vendor A cannot touch vendor B's windows", async () => {
    const a = await makeVendorFixture({ portions: 1, slotUnits: 1 });
    const b = await makeVendorFixture({ portions: 1, slotUnits: 1 });
    await expect(catalog.updateSlotCapacity(a.ownerId, b.vendorId, b.slotId, 100)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(catalog.updateSlotCapacity(a.ownerId, a.vendorId, b.slotId, 100)).rejects.toMatchObject({ code: "NOT_FOUND" });
    const slot = await one<{ total_units: number }>("select total_units from pickup_slots where id = $1", [b.slotId]);
    expect(slot!.total_units).toBe(1);
  });
});

describe("service day generation", () => {
  it("creates evenly spaced windows, a budget per active item and station availability", async () => {
    const f = await makeVendorFixture({ portions: 1, slotUnits: 1, items: 2 });
    const d = new Date(`${localDateWAT()}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 3);
    const localDate = d.toISOString().slice(0, 10);
    const id = await catalog.createServiceDay(f.ownerId, f.vendorId, { localDate, openLocal: "11:30", closeLocal: "12:30", slotMinutes: 15, unitsPerSlot: 8, portionsPerItem: 20, kitchenOpenLocal: "09:00", serviceEvent: "Test event" });
    const slots = await q<{ start_at: Date; total_units: number }>("select start_at, total_units from pickup_slots where service_day_id = $1 order by start_at", [id]);
    expect(slots).toHaveLength(4);
    expect(slots.every((s) => s.total_units === 8)).toBe(true);
    expect(slots[0]!.start_at.toISOString()).toBe(`${localDate}T10:30:00.000Z`); // 11:30 WAT
    const budgets = await q<{ total_portions: number }>("select total_portions from portion_budgets where service_day_id = $1", [id]);
    expect(budgets).toHaveLength(2);
    expect(budgets.every((b) => b.total_portions === 20)).toBe(true);
    expect((await q("select 1 from station_availability where service_day_id = $1", [id])).length).toBeGreaterThan(0);
    const admin = await catalog.getVendorAdmin(f.vendorId, 7);
    expect(admin!.days.some((x) => x.id === id && x.serviceEvent === "Test event")).toBe(true);
    await expect(catalog.createServiceDay(f.kitchenStaffId, f.vendorId, { localDate, openLocal: "11:30", closeLocal: "12:30", slotMinutes: 15, unitsPerSlot: 8, portionsPerItem: 20 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
