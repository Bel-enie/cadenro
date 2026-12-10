import { hashPassword } from "@/lib/auth";
import { config } from "@/lib/config";
import { one, q } from "@/lib/db";
import { localDateWAT, watToUtc } from "@/lib/time";
import { startCheckout } from "@/modules/payments/checkout";
import { platformAccountRef } from "@/modules/payments";
import { mockProvider, settleMockTransaction } from "@/modules/payments/mock-provider";
import { verifyAttempt } from "@/modules/payments/verify";
import { createHold } from "@/modules/reservations";
import { markPreparing, markReady } from "@/modules/fulfilment";

/**
 * Reproducible DEMO tenant. Every vendor, meal, person and order here is fictional; vendors carry is_demo = true and the UI marks them "Sample".
 * Refuses to run unless DATA_MODE=demo with a non-live payment mode. Orders are created through the real
 * hold → checkout → verification path, pinned to the mock provider, so the data is internally consistent, not
 * hand-written, and no sample order ever reaches a real provider (sandbox included).
 */

/** Bump when the fixture changes shape or content; a deployment with an older version loaded rebuilds the sample tenant. */
export const SEED_VERSION = 2;

/**
 * What a loaded sample tenant must match: the fixture version and, outside mock mode, the payment configuration its
 * kitchens are bound to. Switching payment modes therefore rebuilds the sample tenant once on the next deploy.
 */
export function sampleSeedKey(): string {
  const mode = config().PAYMENT_MODE;
  return mode === "mock" ? String(SEED_VERSION) : `${SEED_VERSION}:${mode}`;
}

export const DEMO_ACCOUNTS = {
  student: { email: "student@demo.cadenro.test", password: "demo-student-2026", name: "Ayo Bello" },
  student2: { email: "student2@demo.cadenro.test", password: "demo-student-2026", name: "Bisi Adeyemi" },
  owner: { email: "owner@demo.cadenro.test", password: "demo-vendor-2026", name: "Ngozi Okafor" },
  kitchen: { email: "kitchen@demo.cadenro.test", password: "demo-vendor-2026", name: "Kunle Adebayo" },
  pickup: { email: "pickup@demo.cadenro.test", password: "demo-vendor-2026", name: "Tolu Fashola" },
  admin: { email: "admin@demo.cadenro.test", password: "demo-admin-2026", name: "Cadenro Support" },
} as const;

/** Sample data may exist only in demo data mode and never next to live money. */
export function isSampleEnvironment(c = config()): boolean {
  return c.DATA_MODE === "demo" && c.PAYMENT_MODE !== "novac_live";
}

export function assertDemoEnvironment(): void {
  const c = config();
  if (!isSampleEnvironment(c)) {
    throw new Error(`Refusing to seed/reset: DATA_MODE=${c.DATA_MODE}, PAYMENT_MODE=${c.PAYMENT_MODE}. Sample data is only allowed with DATA_MODE=demo and a non-live payment mode.`);
  }
}

/** Creates a sample account, or restores an existing one to its documented password and name (a reset keeps accounts). */
async function upsertUser(a: { email: string; password: string; name: string }): Promise<string> {
  const hash = await hashPassword(a.password);
  const existing = await one<{ id: string }>(
    "update users set password_hash = $2, display_name = $3, status = 'ACTIVE', updated_at = now() where lower(email) = lower($1) returning id",
    [a.email, hash, a.name],
  );
  if (existing) return existing.id;
  const row = await one<{ id: string }>("insert into users (email, password_hash, display_name) values ($1, $2, $3) returning id", [a.email, hash, a.name]);
  return row!.id;
}

/** Service date for the planner fixture: today if 12:15 WAT is still more than 90 minutes away, otherwise tomorrow. */
export function fixtureServiceDate(now = new Date()): string {
  const today = localDateWAT(now);
  const noonish = watToUtc(today, "12:15");
  if (noonish.getTime() - now.getTime() > 90 * 60_000) return today;
  const tomorrow = new Date(now.getTime() + 86_400_000);
  return localDateWAT(tomorrow);
}

export interface SeedSummary {
  vendorSlugs: string[];
  serviceDate: string;
  paidOrders: number;
  accounts: typeof DEMO_ACCOUNTS;
}

export async function seedDemo(log: (m: string) => void = () => undefined): Promise<SeedSummary> {
  assertDemoEnvironment();
  const already = await one("select 1 from vendors where slug = 'riverside-rice-corner'");
  if (already) throw new Error("Sample data already present. Run `npm run demo:reset` to rebuild it.");

  const ids = {
    student: await upsertUser(DEMO_ACCOUNTS.student),
    student2: await upsertUser(DEMO_ACCOUNTS.student2),
    owner: await upsertUser(DEMO_ACCOUNTS.owner),
    kitchen: await upsertUser(DEMO_ACCOUNTS.kitchen),
    pickup: await upsertUser(DEMO_ACCOUNTS.pickup),
    admin: await upsertUser(DEMO_ACCOUNTS.admin),
  };
  await q("insert into platform_roles (user_id, role) values ($1, 'ADMIN') on conflict do nothing", [ids.admin]);
  await q("insert into platform_roles (user_id, role) values ($1, 'SUPPORT') on conflict do nothing", [ids.admin]);

  // Vendor 1: the planner fixture vendor.
  const v1 = (await one<{ id: string }>(
    `insert into vendors (slug, name, description, location_text, pickup_instructions, is_demo, status, published, approved_at, approved_by, payment_account_ref, policy_text, min_lead_minutes, packing_buffer_minutes, grace_minutes)
     values ('riverside-rice-corner', 'Riverside Rice Corner', 'Jollof, fried rice, grilled fish and sides, cooked in batches against pre-orders.',
             'Near the Faculty of Arts walkway', 'Show your pickup code at the green counter. Orders are handed over by name of the code only.',
             true, 'APPROVED', true, now(), $1, $2, 'Cancel before preparation starts for a full refund review. Uncollected meals within the 15-minute grace period are held; after that, contact the vendor.', 15, 5, 15)
     returning id`,
    [ids.admin, platformAccountRef() ?? "mock-merchant-riverside"],
  ))!.id;
  for (const [uid, role] of [[ids.owner, "OWNER"], [ids.kitchen, "KITCHEN"], [ids.pickup, "PICKUP"]] as const) {
    await q("insert into vendor_memberships (vendor_id, user_id, role) values ($1, $2, $3)", [v1, uid, role]);
  }
  const stove = (await one<{ id: string }>("insert into kitchen_stations (vendor_id, name) values ($1, 'Rice stove') returning id", [v1]))!.id;
  const grill = (await one<{ id: string }>("insert into kitchen_stations (vendor_id, name) values ($1, 'Protein grill') returning id", [v1]))!.id;
  const items1 = [
    { name: "Jollof rice & chicken", category: "Rice", price: 180000, prep: 15, cap: 12, station: stove, desc: "Party-style jollof with a grilled chicken quarter." },
    { name: "Fried rice & beef", category: "Rice", price: 170000, prep: 15, cap: 12, station: stove, desc: "Vegetable fried rice with peppered beef." },
    { name: "Grilled fish & plantain", category: "Grill", price: 220000, prep: 20, cap: 8, station: grill, desc: "Grilled tilapia with fried plantain." },
    { name: "Moi moi", category: "Sides", price: 50000, prep: 10, cap: 20, station: stove, desc: "Steamed bean pudding." },
  ];
  const itemIds1: string[] = [];
  for (const it of items1) {
    const row = await one<{ id: string }>(
      "insert into menu_items (vendor_id, station_id, name, description, category, allergen_note, price_kobo, prep_minutes, batch_capacity) values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id",
      [v1, it.station, it.name, it.desc, it.category, "Vendor-entered, not verified by Cadenro: may contain nuts, fish, gluten.", it.price, it.prep, it.cap],
    );
    itemIds1.push(row!.id);
  }

  // Vendor 2: a second storefront so the marketplace has more than one card.
  const v2 = (await one<{ id: string }>(
    `insert into vendors (slug, name, description, location_text, pickup_instructions, is_demo, status, published, approved_at, approved_by, payment_account_ref, policy_text, min_lead_minutes)
     values ('sunrise-amala-spot', 'Sunrise Amala Spot', 'Amala with ewedu or gbegiri and assorted meat, plus chilled zobo.', 'Behind the sports complex', 'Collect at the side window; show your code.',
             true, 'APPROVED', true, now(), $1, $2, 'Full refund review if cancelled before preparation.', 20) returning id`,
    [ids.admin, platformAccountRef() ?? "mock-merchant-sunrise"],
  ))!.id;
  const owner2 = await upsertUser({ email: "owner2@demo.cadenro.test", password: "demo-vendor-2026", name: "Femi Alabi" });
  await q("insert into vendor_memberships (vendor_id, user_id, role) values ($1, $2, 'OWNER')", [v2, owner2]);
  const pot = (await one<{ id: string }>("insert into kitchen_stations (vendor_id, name) values ($1, 'Main pot') returning id", [v2]))!.id;
  for (const it of [
    { name: "Amala & ewedu", category: "Swallow", price: 120000, prep: 10, cap: 15, desc: "Soft amala with ewedu and a piece of assorted meat." },
    { name: "Amala, gbegiri & assorted", category: "Swallow", price: 160000, prep: 10, cap: 15, desc: "Amala with gbegiri, ewedu and a generous serving of assorted meat." },
    { name: "Zobo drink", category: "Drinks", price: 30000, prep: 5, cap: 30, desc: "Chilled hibiscus drink, lightly sweetened." },
  ]) {
    await q("insert into menu_items (vendor_id, station_id, name, description, category, price_kobo, prep_minutes, batch_capacity) values ($1, $2, $3, $4, $5, $6, $7, $8)", [v2, pot, it.name, it.desc, it.category, it.price, it.prep, it.cap]);
  }

  // Service days: fixture date and the following two days for both vendors.
  const serviceDate = fixtureServiceDate();
  const dates = [0, 1, 2].map((d) => localDateWAT(new Date(watToUtc(serviceDate, "12:00").getTime() + d * 86_400_000)));
  const dayIds: Record<string, string> = {};
  for (const vendorId of [v1, v2]) {
    for (const date of dates) {
      const dayId = (await one<{ id: string }>("insert into service_days (vendor_id, local_date, service_event) values ($1, $2::date, $3) returning id", [vendorId, date, date <= "2026-12-12" && date >= "2026-12-10" ? "Convocation week" : null]))!.id;
      if (vendorId === v1) dayIds[date] = dayId;
      const open = watToUtc(date, "11:30");
      for (let t = open.getTime(); t < watToUtc(date, "14:30").getTime(); t += 15 * 60_000) {
        await q("insert into pickup_slots (vendor_id, service_day_id, start_at, end_at, total_units) values ($1, $2, $3, $4, $5)", [vendorId, dayId, new Date(t), new Date(t + 15 * 60_000), vendorId === v1 ? 30 : 20]);
      }
      const items = await q<{ id: string; batch_capacity: number }>("select id, batch_capacity from menu_items where vendor_id = $1", [vendorId]);
      for (const it of items) await q("insert into portion_budgets (vendor_id, service_day_id, menu_item_id, total_portions) values ($1, $2, $3, $4)", [vendorId, dayId, it.id, it.batch_capacity * 4]);
      const stations = await q<{ id: string }>("select id from kitchen_stations where vendor_id = $1", [vendorId]);
      for (const st of stations) await q("insert into station_availability (vendor_id, station_id, service_day_id, starts_at, ends_at) values ($1, $2, $3, $4, $5)", [vendorId, st.id, dayId, watToUtc(date, "09:00"), watToUtc(date, "15:00")]);
    }
  }

  // TRD planner fixture: 24 paid jollof portions due in the 12:15 window (batch 12, prep 15 min, one stove) → two sequential batches.
  const fixtureDay = dayIds[serviceDate]!;
  const slot1215 = (await one<{ id: string }>("select id from pickup_slots where service_day_id = $1 and start_at = $2", [fixtureDay, watToUtc(serviceDate, "12:15")]))!.id;
  const slot1300 = (await one<{ id: string }>("select id from pickup_slots where service_day_id = $1 and start_at = $2", [fixtureDay, watToUtc(serviceDate, "13:00")]))!.id;
  let paidOrders = 0;
  const pay = async (studentId: string, slotId: string, lines: Array<{ idx: number; qty: number }>) => {
    const hold = await createHold(studentId, { vendorId: v1, slotId, items: lines.map((l) => ({ menuItemId: itemIds1[l.idx]!, quantity: l.qty, menuVersion: 1 })) }, `seed-${paidOrders}-${Date.now()}`);
    const checkout = await startCheckout(studentId, hold.orderId, `seed-co-${paidOrders}-${Date.now()}`, { provider: mockProvider });
    await settleMockTransaction(checkout.merchantReference, { outcome: "success" });
    const out = await verifyAttempt(checkout.merchantReference, { type: "SYSTEM", id: null }, "seed");
    if (out.commit !== "VERIFIED_ALLOCATED") throw new Error(`seed payment did not allocate: ${out.commit}`);
    paidOrders++;
    return hold.orderId;
  };
  const extras: string[] = [];
  for (let i = 0; i < 6; i++) extras.push(await upsertUser({ email: `tester${i + 1}@demo.cadenro.test`, password: "demo-student-2026", name: `Tester ${i + 1}` }));
  // 24 jollof portions across seven orders: 4+4+4+4+3+3+2
  const jollofQty = [4, 4, 4, 4, 3, 3, 2];
  const students = [ids.student, ids.student2, ...extras];
  for (let i = 0; i < jollofQty.length; i++) await pay(students[i % students.length]!, slot1215, [{ idx: 0, qty: jollofQty[i]! }]);
  // A few mixed orders for the 13:00 window, one already prepared and ready (so the kitchen board and scanner have something to show).
  await pay(ids.student2, slot1300, [{ idx: 1, qty: 2 }, { idx: 3, qty: 2 }]);
  const readyOrder = await pay(extras[0]!, slot1300, [{ idx: 2, qty: 1 }]);
  const ro = (await one<{ version: number }>("select version from orders where id = $1", [readyOrder]))!;
  const prepped = await markPreparing(ids.kitchen, v1, readyOrder, ro.version);
  await markReady(ids.kitchen, v1, readyOrder, prepped.version);
  // One unpaid live hold so "holds vs paid" is visible on the vendor dashboard.
  await createHold(extras[1]!, { vendorId: v1, slotId: slot1300, items: [{ menuItemId: itemIds1[0]!, quantity: 1, menuVersion: 1 }] }, `seed-hold-${Date.now()}`);

  await q("insert into app_meta (key, value) values ('demo_seed_version', $1) on conflict (key) do update set value = excluded.value, updated_at = now()", [sampleSeedKey()]);
  log(`Seeded sample tenant v${SEED_VERSION} for ${serviceDate}: ${paidOrders} paid orders, 1 ready, 1 live hold.`);
  return { vendorSlugs: ["riverside-rice-corner", "sunrise-amala-spot"], serviceDate, paidOrders, accounts: DEMO_ACCOUNTS };
}

/**
 * Tables a sample reset never touches: people's accounts, their sign-ins and platform roles. Nothing in them
 * references tenant data, so truncating everything else (with cascade) leaves them intact.
 */
export const RESET_KEEPS_TABLES = ["schema_migrations", "users", "sessions", "platform_roles"] as const;

/** Kitchens not marked as sample. A reset would erase them, so it refuses while any exist. */
export async function nonSampleVendorCount(): Promise<number> {
  const row = await one<{ n: string }>("select count(*)::text as n from vendors where not is_demo");
  return Number(row?.n ?? 0);
}

/**
 * Rebuilds the sample tenant (demo environment only): clears kitchens, menus, orders, payments and their history,
 * then re-seeds. Accounts and sessions are kept, so people who signed up stay signed up and signed in; the
 * sample accounts get their documented passwords back. Refuses if any kitchen is not marked as sample.
 */
export async function resetDemo(log: (m: string) => void = () => undefined): Promise<SeedSummary> {
  assertDemoEnvironment();
  const real = await nonSampleVendorCount();
  if (real > 0) throw new Error(`Refusing to reset: ${real} kitchen(s) are not marked as sample data, and a reset would erase them.`);
  const keep = RESET_KEEPS_TABLES as readonly string[];
  const tables = (await q<{ tablename: string }>("select tablename from pg_tables where schemaname = 'public'")).filter((t) => !keep.includes(t.tablename));
  await q(`truncate table ${tables.map((t) => `"${t.tablename}"`).join(", ")} restart identity cascade`);
  log("Sample data cleared; accounts and sign-ins kept.");
  return seedDemo(log);
}
