import { hashPassword } from "@/lib/auth";
import { config } from "@/lib/config";
import { one, q, withTx } from "@/lib/db";
import { localDateWAT, watToUtc } from "@/lib/time";
import { startCheckout } from "@/modules/payments/checkout";
import { platformAccountRef } from "@/modules/payments";
import { mockProvider, settleMockTransaction } from "@/modules/payments/mock-provider";
import { verifyAttempt } from "@/modules/payments/verify";
import { createHold } from "@/modules/reservations";
import { getCollectionToken, markPreparing, markReady, redeemPickupCode } from "@/modules/fulfilment";
import { submitReview } from "@/modules/reviews";

/**
 * Reproducible DEMO tenant. Every vendor, meal, person and order here is fictional; vendors carry is_demo = true. Pages carry no per-item label; the payment mode is stated at the bottom of every page.
 * Refuses to run unless DATA_MODE=demo with a non-live payment mode. Orders are created through the real
 * hold → checkout → verification path, pinned to the mock provider, so the data is internally consistent, not
 * hand-written, and no sample order ever reaches a real provider (sandbox included).
 */

/** Bump when the fixture changes shape or content; a deployment with an older version loaded rebuilds the sample tenant. */
export const SEED_VERSION = 5;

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

type SampleKitchen = {
  slug: string;
  name: string;
  description: string;
  location: string;
  pickup: string;
  owner: string;
  station: string;
  open: string;
  close: string;
  units: number;
  leadMinutes: number;
  items: Array<{ name: string; category: string; price: number; prep: number; cap: number; desc: string }>;
};

/**
 * Kitchens under the names of eight Ile-Ife restaurants the owner chose for the hackathon presentation. None of them
 * has joined Cadenro or supplied a menu: every item and price is an invented sample in the style the owner described
 * (Quick Pasta: spaghetti and chicken only), and the cards carry the Sample label like every sample kitchen.
 * Each gets a sample owner account, owner3 to owner10.
 */
export const SAMPLE_KITCHENS: SampleKitchen[] = [
  {
    slug: "orente-grills", name: "Orente Grills", owner: "Orente Grills team", station: "Charcoal grill",
    description: "Grilled fish, peppered chicken and suya, cooked for your pickup time.",
    location: "OAU campus", pickup: "Show your pickup code at the counter.",
    open: "12:00", close: "16:00", units: 16, leadMinutes: 25,
    items: [
      { name: "Grilled fish & plantain", category: "Grill", price: 250000, prep: 25, cap: 6, desc: "Whole fish grilled in pepper sauce, with plantain." },
      { name: "Peppered chicken & chips", category: "Grill", price: 200000, prep: 20, cap: 10, desc: "Grilled chicken in pepper sauce with chips." },
      { name: "Beef suya", category: "Grill", price: 100000, prep: 10, cap: 15, desc: "Spiced beef skewers with onions and yaji." },
    ],
  },
  {
    slug: "quick-pasta", name: "Quick Pasta", owner: "Quick Pasta team", station: "Pasta stove",
    description: "Spaghetti and chicken, and nothing else.",
    location: "Ile-Ife", pickup: "Show your pickup code at the counter.",
    open: "11:30", close: "15:00", units: 20, leadMinutes: 15,
    items: [
      { name: "Spaghetti & chicken", category: "Pasta", price: 150000, prep: 12, cap: 15, desc: "Stir-fried spaghetti with a piece of fried chicken." },
      { name: "Spaghetti & chicken, large", category: "Pasta", price: 200000, prep: 12, cap: 10, desc: "A bigger plate of spaghetti with two pieces of chicken." },
    ],
  },
  {
    slug: "kingsfoodies", name: "Kingsfoodies", owner: "Kingsfoodies team", station: "Rice pots",
    description: "Ofada, white rice and stew, and dodo, served from big pots at lunch.",
    location: "Ile-Ife", pickup: "Show your pickup code at the counter.",
    open: "11:30", close: "14:30", units: 24, leadMinutes: 15,
    items: [
      { name: "Ofada rice & ayamase", category: "Rice", price: 180000, prep: 10, cap: 15, desc: "Local ofada rice with green pepper stew." },
      { name: "White rice & stew", category: "Rice", price: 130000, prep: 8, cap: 20, desc: "White rice with tomato stew and one piece of beef." },
      { name: "Dodo", category: "Sides", price: 50000, prep: 8, cap: 20, desc: "Fried ripe plantain." },
    ],
  },
  {
    slug: "quickbite", name: "Quickbite", owner: "Quickbite team", station: "Fryer",
    description: "Small chops packs for one, and party trays ordered ahead.",
    location: "Ile-Ife", pickup: "Show your pickup code at the counter.",
    open: "12:00", close: "17:00", units: 12, leadMinutes: 30,
    items: [
      { name: "Small chops pack", category: "Small chops", price: 150000, prep: 15, cap: 12, desc: "Puff-puff, samosa, spring rolls and a chicken wing." },
      { name: "Small chops party tray", category: "Small chops", price: 2500000, prep: 45, cap: 2, desc: "Jollof and fried rice, grilled chicken, plantain, puff-puff, samosa, spring rolls, meat pies and suya." },
    ],
  },
  {
    slug: "country-kitchen", name: "Country Kitchen", owner: "Country Kitchen team", station: "Soup pots",
    description: "Swallow and soups, plus ewa agoyin.",
    location: "Idi Omo, Ile-Ife", pickup: "Show your pickup code at the counter.",
    open: "11:30", close: "15:00", units: 20, leadMinutes: 15,
    items: [
      { name: "Pounded yam & egusi", category: "Swallow", price: 180000, prep: 10, cap: 15, desc: "Pounded yam with egusi soup and one piece of meat." },
      { name: "Eba & efo riro", category: "Swallow", price: 130000, prep: 8, cap: 15, desc: "Eba with efo riro and one piece of meat." },
      { name: "Ewa agoyin & bread", category: "Sides", price: 90000, prep: 8, cap: 20, desc: "Mashed beans with agoyin pepper sauce and a loaf of bread." },
    ],
  },
  {
    slug: "foodhut", name: "Foodhut", owner: "Foodhut team", station: "Shawarma grill",
    description: "Chicken and beef shawarma rolled to order, with chilled Chapman.",
    location: "Ile-Ife", pickup: "Show your pickup code at the counter.",
    open: "13:00", close: "18:00", units: 15, leadMinutes: 20,
    items: [
      { name: "Chicken shawarma", category: "Shawarma", price: 200000, prep: 8, cap: 12, desc: "Chicken, cabbage and cream in a toasted wrap." },
      { name: "Beef shawarma", category: "Shawarma", price: 180000, prep: 8, cap: 12, desc: "Beef, cabbage and cream in a toasted wrap." },
      { name: "Chapman", category: "Drinks", price: 70000, prep: 3, cap: 20, desc: "Chilled Chapman with cucumber." },
    ],
  },
  {
    slug: "captain-cook", name: "Captain Cook", owner: "Captain Cook team", station: "Kitchen",
    description: "Chicken and chips, peppered turkey and fried yam.",
    location: "Ile-Ife", pickup: "Show your pickup code at the counter.",
    open: "12:00", close: "17:00", units: 18, leadMinutes: 20,
    items: [
      { name: "Chicken & chips", category: "Grill", price: 220000, prep: 15, cap: 10, desc: "Fried chicken with chips." },
      { name: "Peppered turkey & fried yam", category: "Grill", price: 250000, prep: 15, cap: 10, desc: "Peppered turkey with fried yam." },
      { name: "Coleslaw", category: "Sides", price: 50000, prep: 5, cap: 20, desc: "Cabbage and carrot coleslaw." },
    ],
  },
  {
    slug: "cushy-cuisine", name: "Cushy Cuisine", owner: "Cushy Cuisine team", station: "Kitchen",
    description: "Asun rice, native rice and chilled zobo.",
    location: "Ile-Ife", pickup: "Show your pickup code at the counter.",
    open: "11:30", close: "15:00", units: 18, leadMinutes: 15,
    items: [
      { name: "Asun rice", category: "Rice", price: 200000, prep: 12, cap: 12, desc: "Rice cooked with spicy grilled goat meat." },
      { name: "Native rice", category: "Rice", price: 160000, prep: 12, cap: 12, desc: "Palm-oil rice with dried fish and vegetables." },
      { name: "Zobo drink", category: "Drinks", price: 40000, prep: 3, cap: 25, desc: "Chilled hibiscus drink." },
    ],
  },
];

export interface SeedSummary {
  vendorSlugs: string[];
  serviceDate: string;
  paidOrders: number;
  accounts: typeof DEMO_ACCOUNTS;
}

/**
 * The public sample staff accounts (owner, kitchen staff, pickup desk) can open every kitchen marked as sample
 * data, so an order placed at any sample kitchen can be followed through to pickup. Never a real kitchen.
 * Idempotent; returns how many memberships it added.
 */
export async function ensureSampleStaffAccess(): Promise<number> {
  const rows = await q<{ vendor_id: string }>(
    `insert into vendor_memberships (vendor_id, user_id, role)
     select v.id, u.id, s.role
       from vendors v
       cross join (values ($1::text, 'OWNER'), ($2::text, 'KITCHEN'), ($3::text, 'PICKUP')) as s(email, role)
       join users u on lower(u.email) = lower(s.email)
      where v.is_demo
     on conflict (vendor_id, user_id) do nothing
     returning vendor_id`,
    [DEMO_ACCOUNTS.owner.email, DEMO_ACCOUNTS.kitchen.email, DEMO_ACCOUNTS.pickup.email],
  );
  return rows.length;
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
             'Near the Faculty of Arts walkway', 'Show your pickup code at the green counter. Orders are handed over against the code only, never by name.',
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
    { name: "Fried rice & chicken", category: "Rice", price: 170000, prep: 15, cap: 12, station: stove, desc: "Vegetable fried rice with chicken and prawns." },
    { name: "Grilled fish & plantain", category: "Grill", price: 220000, prep: 20, cap: 8, station: grill, desc: "Whole fish grilled in pepper sauce, with plantain." },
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

  // The presentation's kitchens (see SAMPLE_KITCHENS): menus and prices are invented samples.
  const hours: Array<{ vendorId: string; open: string; close: string; units: number }> = [
    { vendorId: v1, open: "11:30", close: "14:30", units: 30 },
    { vendorId: v2, open: "11:30", close: "14:30", units: 20 },
  ];
  for (const [n, k] of SAMPLE_KITCHENS.entries()) {
    const vid = (await one<{ id: string }>(
      `insert into vendors (slug, name, description, location_text, pickup_instructions, is_demo, status, published, approved_at, approved_by, payment_account_ref, policy_text, min_lead_minutes)
       values ($1, $2, $3, $4, $5, true, 'APPROVED', true, now(), $6, $7, 'Full refund review if cancelled before preparation.', $8) returning id`,
      [k.slug, k.name, k.description, k.location, k.pickup, ids.admin, platformAccountRef() ?? `mock-merchant-${k.slug}`, k.leadMinutes],
    ))!.id;
    const ownerId = await upsertUser({ email: `owner${n + 3}@demo.cadenro.test`, password: "demo-vendor-2026", name: k.owner });
    await q("insert into vendor_memberships (vendor_id, user_id, role) values ($1, $2, 'OWNER')", [vid, ownerId]);
    const station = (await one<{ id: string }>("insert into kitchen_stations (vendor_id, name) values ($1, $2) returning id", [vid, k.station]))!.id;
    for (const it of k.items) {
      await q("insert into menu_items (vendor_id, station_id, name, description, category, price_kobo, prep_minutes, batch_capacity) values ($1, $2, $3, $4, $5, $6, $7, $8)", [vid, station, it.name, it.desc, it.category, it.price, it.prep, it.cap]);
    }
    hours.push({ vendorId: vid, open: k.open, close: k.close, units: k.units });
  }

  await ensureSampleStaffAccess();

  // Service days: fixture date and the following two days for every sample kitchen.
  const serviceDate = fixtureServiceDate();
  const dates = [0, 1, 2].map((d) => localDateWAT(new Date(watToUtc(serviceDate, "12:00").getTime() + d * 86_400_000)));
  const dayIds: Record<string, string> = {};
  for (const { vendorId, open: opens, close, units } of hours) {
    for (const date of dates) {
      const dayId = (await one<{ id: string }>("insert into service_days (vendor_id, local_date, service_event) values ($1, $2::date, $3) returning id", [vendorId, date, date <= "2026-12-12" && date >= "2026-12-10" ? "Convocation week" : null]))!.id;
      if (vendorId === v1) dayIds[date] = dayId;
      const open = watToUtc(date, opens);
      for (let t = open.getTime(); t < watToUtc(date, close).getTime(); t += 15 * 60_000) {
        await q("insert into pickup_slots (vendor_id, service_day_id, start_at, end_at, total_units) values ($1, $2, $3, $4, $5)", [vendorId, dayId, new Date(t), new Date(t + 15 * 60_000), units]);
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

  // Sample reviews, only on the two invented kitchens (never under a real restaurant's name). Each comes from a
  // sample order that went through the real flow (paid, cooked, ready, collected with its pickup code) first.
  const collectAndReview = async (
    studentId: string,
    vendorId: string,
    staffId: string,
    slotId: string,
    items: Array<{ menuItemId: string; quantity: number }>,
    review: { rating: number; comment: string },
  ) => {
    const hold = await createHold(studentId, { vendorId, slotId, items: items.map((i) => ({ ...i, menuVersion: 1 })) }, `seed-r-${paidOrders}-${Date.now()}`);
    const checkout = await startCheckout(studentId, hold.orderId, `seed-rco-${paidOrders}-${Date.now()}`, { provider: mockProvider });
    await settleMockTransaction(checkout.merchantReference, { outcome: "success" });
    const out = await verifyAttempt(checkout.merchantReference, { type: "SYSTEM", id: null }, "seed");
    if (out.commit !== "VERIFIED_ALLOCATED") throw new Error(`seed payment did not allocate: ${out.commit}`);
    paidOrders++;
    const v0 = (await one<{ version: number }>("select version from orders where id = $1", [hold.orderId]))!;
    const prepping = await markPreparing(staffId, vendorId, hold.orderId, v0.version);
    await markReady(staffId, vendorId, hold.orderId, prepping.version);
    const token = await getCollectionToken(studentId, hold.orderId);
    await redeemPickupCode(staffId, vendorId, token.manualCode, `seed-redeem-${hold.orderId.replace(/-/g, "").slice(0, 16)}`);
    await submitReview(studentId, hold.orderId, review);
  };
  const slotAt = async (vendorId: string, time: string) =>
    (await one<{ id: string }>("select s.id from pickup_slots s join service_days d on d.id = s.service_day_id where s.vendor_id = $1 and d.local_date = $2::date and s.start_at = $3", [vendorId, serviceDate, watToUtc(serviceDate, time)]))!.id;
  const itemId = async (vendorId: string, name: string) =>
    (await one<{ id: string }>("select id from menu_items where vendor_id = $1 and name = $2", [vendorId, name]))!.id;
  const r1330 = await slotAt(v1, "13:30");
  const r1345 = await slotAt(v1, "13:45");
  await collectAndReview(ids.student, v1, ids.owner, r1330, [{ menuItemId: itemIds1[0]!, quantity: 1 }], { rating: 5, comment: "Jollof was hot and ready when I got to the counter. No queue at all." });
  await collectAndReview(ids.student2, v1, ids.owner, r1330, [{ menuItemId: itemIds1[1]!, quantity: 1 }], { rating: 4, comment: "Good portion of fried rice. The pickup code worked the first time." });
  await collectAndReview(ids.student, v1, ids.owner, r1345, [{ menuItemId: itemIds1[2]!, quantity: 1 }], { rating: 5, comment: "The fish was worth it, and it was ready right on time." });
  const s1330 = await slotAt(v2, "13:30");
  await collectAndReview(ids.student2, v2, owner2, s1330, [{ menuItemId: await itemId(v2, "Amala & ewedu"), quantity: 1 }], { rating: 4, comment: "Soft amala and fresh ewedu. I would order again." });
  await collectAndReview(ids.student, v2, owner2, s1330, [{ menuItemId: await itemId(v2, "Amala, gbegiri & assorted"), quantity: 1 }, { menuItemId: await itemId(v2, "Zobo drink"), quantity: 1 }], { rating: 5, comment: "Zobo was properly chilled. Easy pickup at the side window." });

  await q("insert into app_meta (key, value) values ('demo_seed_version', $1) on conflict (key) do update set value = excluded.value, updated_at = now()", [sampleSeedKey()]);
  log(`Seeded sample tenant v${SEED_VERSION} for ${serviceDate}: ${paidOrders} paid orders, 1 ready, 5 collected and reviewed, 1 live hold.`);
  return { vendorSlugs: ["riverside-rice-corner", "sunrise-amala-spot", ...SAMPLE_KITCHENS.map((k) => k.slug)], serviceDate, paidOrders, accounts: DEMO_ACCOUNTS };
}

/**
 * Tables a sample reset never touches: people's accounts, their sign-ins and platform roles, and the feedback real
 * people sent through /feedback. Nothing in them references tenant data, so truncating everything else (with
 * cascade) leaves them intact.
 */
export const RESET_KEEPS_TABLES = ["schema_migrations", "users", "sessions", "platform_roles", "feedback_responses"] as const;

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
  await truncateWithRetry(tables.map((t) => t.tablename), log);
  log("Sample data cleared; accounts and sign-ins kept.");
  return seedDemo(log);
}

const LOCK_RETRYABLE = new Set(["55P03", "40P01"]); // lock_not_available, deadlock_detected

/**
 * TRUNCATE needs an exclusive lock on every table, so on a live database it queues behind open
 * transactions and can deadlock with requests that are still running. Wait at most ten seconds per
 * try, then back off and try again; the statement is atomic, so a failed try changes nothing.
 */
async function truncateWithRetry(tables: string[], log: (m: string) => void, attempts = 8): Promise<void> {
  const sql = `truncate table ${tables.map((t) => `"${t}"`).join(", ")} restart identity cascade`;
  for (let attempt = 1; ; attempt++) {
    try {
      await withTx(async (tx) => {
        await tx.query("set local lock_timeout = '10s'");
        await tx.query(sql);
      }, 0);
      return;
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (!code || !LOCK_RETRYABLE.has(code) || attempt >= attempts) throw err;
      const others = await q<{ state: string | null; n: number; oldest: number | null }>(
        `select state, count(*)::int as n, max(extract(epoch from now() - xact_start))::int as oldest
           from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() group by state`,
      ).catch(() => []);
      const seen = others.map((o) => `${o.n} ${o.state ?? "unknown"}${o.oldest ? ` (oldest transaction ${o.oldest}s)` : ""}`).join(", ");
      log(`Clearing sample data was blocked by other sessions (${code === "40P01" ? "deadlock" : "lock wait over 10s"}${seen ? `; ${seen}` : ""}). Retry ${attempt} of ${attempts - 1}.`);
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
}
