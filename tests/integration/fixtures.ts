import { randomBytes } from "node:crypto";
import { applyTestEnv } from "./env";

applyTestEnv();
const { q, one } = await import("@/lib/db");

const rand = () => randomBytes(5).toString("hex");

/** Empties every application table. Test database only. */
export async function resetDb(): Promise<void> {
  const tables = await q<{ tablename: string }>(
    "select tablename from pg_tables where schemaname = 'public' and tablename <> 'schema_migrations'",
  );
  if (!tables.length) throw new Error("no tables found: migrations did not run");
  await q(`truncate table ${tables.map((t) => `"${t.tablename}"`).join(", ")} restart identity cascade`);
}

export async function makeUser(label = "user"): Promise<string> {
  const row = await one<{ id: string }>(
    "insert into users (email, password_hash, display_name) values ($1, 'not-a-real-hash', $2) returning id",
    [`${label}-${rand()}@test.invalid`, `Test ${label}`],
  );
  return row!.id;
}

export interface VendorFixtureOptions {
  /** Portion budget per menu item. */
  portions: number;
  /** Pickup units for each slot. */
  slotUnits: number;
  items?: number;
  slots?: number;
  /** Minutes from now until the first slot starts. */
  slotStartsInMinutes?: number;
  minLeadMinutes?: number;
  priceKobo?: number;
  prepMinutes?: number;
  batchCapacity?: number;
  approved?: boolean;
}

export interface VendorFixture {
  vendorId: string;
  slug: string;
  ownerId: string;
  kitchenStaffId: string;
  pickupStaffId: string;
  studentId: string;
  stationId: string;
  serviceDayId: string;
  slotId: string;
  slotIds: string[];
  itemIds: string[];
  budgetIds: string[];
  slotStart: Date;
}

/** Creates an approved, published, clearly fictional vendor with menu, budgets and pickup slots. */
export async function makeVendorFixture(o: VendorFixtureOptions): Promise<VendorFixture> {
  const slug = `test-kitchen-${rand()}`;
  const approved = o.approved ?? true;
  const ownerId = await makeUser("owner");
  const kitchenStaffId = await makeUser("kitchen");
  const pickupStaffId = await makeUser("pickup");
  const studentId = await makeUser("student");

  const vendor = await one<{ id: string }>(
    `insert into vendors (slug, name, location_text, is_demo, status, published, approved_at, payment_account_ref, min_lead_minutes)
     values ($1, $2, 'Test location', true, $3, $4, $5, $6, $7) returning id`,
    [slug, `Test Kitchen ${slug.slice(-4)}`, approved ? "APPROVED" : "PENDING", approved, approved ? new Date() : null, `mock-merchant-${slug}`, o.minLeadMinutes ?? 0],
  );
  const vendorId = vendor!.id;
  for (const [userId, role] of [
    [ownerId, "OWNER"],
    [kitchenStaffId, "KITCHEN"],
    [pickupStaffId, "PICKUP"],
  ] as const) {
    await q("insert into vendor_memberships (vendor_id, user_id, role) values ($1, $2, $3)", [vendorId, userId, role]);
  }

  const station = await one<{ id: string }>("insert into kitchen_stations (vendor_id, name) values ($1, 'Main stove') returning id", [vendorId]);
  const stationId = station!.id;

  const slotStart = new Date(Date.now() + (o.slotStartsInMinutes ?? 120) * 60_000);
  slotStart.setSeconds(0, 0);
  const day = await one<{ id: string }>(
    "insert into service_days (vendor_id, local_date) values ($1, ($2::timestamptz at time zone 'Africa/Lagos')::date) returning id",
    [vendorId, slotStart],
  );
  const serviceDayId = day!.id;
  await q(
    "insert into station_availability (vendor_id, station_id, service_day_id, starts_at, ends_at) values ($1, $2, $3, $4, $5)",
    [vendorId, stationId, serviceDayId, new Date(slotStart.getTime() - 4 * 3600_000), new Date(slotStart.getTime() + 4 * 3600_000)],
  );

  const slotIds: string[] = [];
  for (let i = 0; i < (o.slots ?? 1); i++) {
    const start = new Date(slotStart.getTime() + i * 15 * 60_000);
    const slot = await one<{ id: string }>(
      "insert into pickup_slots (vendor_id, service_day_id, start_at, end_at, total_units) values ($1, $2, $3, $4, $5) returning id",
      [vendorId, serviceDayId, start, new Date(start.getTime() + 15 * 60_000), o.slotUnits],
    );
    slotIds.push(slot!.id);
  }

  const itemIds: string[] = [];
  const budgetIds: string[] = [];
  for (let i = 0; i < (o.items ?? 1); i++) {
    const item = await one<{ id: string }>(
      `insert into menu_items (vendor_id, station_id, name, price_kobo, prep_minutes, batch_capacity)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [vendorId, stationId, `Test meal ${i + 1}`, o.priceKobo ?? 150_000, o.prepMinutes ?? 15, o.batchCapacity ?? 12],
    );
    itemIds.push(item!.id);
    const budget = await one<{ id: string }>(
      "insert into portion_budgets (vendor_id, service_day_id, menu_item_id, total_portions) values ($1, $2, $3, $4) returning id",
      [vendorId, serviceDayId, item!.id, o.portions],
    );
    budgetIds.push(budget!.id);
  }

  return {
    vendorId,
    slug,
    ownerId,
    kitchenStaffId,
    pickupStaffId,
    studentId,
    stationId,
    serviceDayId,
    slotId: slotIds[0]!,
    slotIds,
    itemIds,
    budgetIds,
    slotStart,
  };
}

export async function counters(f: Pick<VendorFixture, "slotIds" | "budgetIds">) {
  const slots = await q<{ id: string; total_units: number; held_units: number; allocated_units: number }>(
    "select id, total_units, held_units, allocated_units from pickup_slots where id = any($1) order by start_at",
    [f.slotIds],
  );
  const budgets = await q<{ id: string; total_portions: number; held_portions: number; allocated_portions: number }>(
    "select id, total_portions, held_portions, allocated_portions from portion_budgets where id = any($1) order by id",
    [f.budgetIds],
  );
  return { slots, budgets };
}
