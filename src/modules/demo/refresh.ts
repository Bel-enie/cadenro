import { one, q, withTx } from "@/lib/db";
import { localDateWAT, watToUtc } from "@/lib/time";
import { markPreparing, markReady } from "@/modules/fulfilment";
import { startCheckout } from "@/modules/payments/checkout";
import { mockProvider, settleMockTransaction } from "@/modules/payments/mock-provider";
import { verifyAttempt } from "@/modules/payments/verify";
import { createHold } from "@/modules/reservations";
import { DEMO_ACCOUNTS, ensureSampleStaffAccess, fixtureServiceDate, isSampleEnvironment, sampleSeedKey } from "./seed";

/**
 * Keeps the sample tenant usable day after day without a reset. It only ever ADDS what is missing:
 *   1. service days (pickup windows, portion budgets, station hours) for the fixture date and the two days after it,
 *      for every sample kitchen, copied from that kitchen's latest day so a kitchen's own edits carry forward;
 *   2. the TRD planner fixture on the fixture date (24 paid jollof portions in the 12:15 window, a mixed 13:00
 *      order and one order marked ready), made through the real hold → checkout → verification path on the
 *      mock provider, exactly as the seed makes them.
 * It never deletes, edits or re-dates an existing order, payment, day or window. It runs only in a sample
 * environment (DATA_MODE=demo, never live payments) and only on a tenant loaded at the current seed version.
 * A lease row in app_meta keeps concurrent runs (cron, deploy, an opportunistic request) from overlapping.
 */

const FIXTURE_KEY = "demo_fixture_date";
const LEASE_KEY = "demo_refresh_lease";
const FIXTURE_VENDOR = "riverside-rice-corner";

export interface RefreshSummary {
  ran: boolean;
  reason: string;
  fixtureDate: string;
  daysAdded: number;
  fixtureOrders: number;
}

const addDays = (date: string, n: number) => localDateWAT(new Date(watToUtc(date, "12:00").getTime() + n * 86_400_000));

export async function refreshSampleData(now = new Date(), log: (m: string) => void = () => undefined): Promise<RefreshSummary> {
  const fixtureDate = fixtureServiceDate(now);
  const out = (ran: boolean, reason: string, daysAdded = 0, fixtureOrders = 0): RefreshSummary => ({ ran, reason, fixtureDate, daysAdded, fixtureOrders });
  if (!isSampleEnvironment()) return out(false, "not a sample environment");
  const loaded = await one<{ value: string }>("select value from app_meta where key = 'demo_seed_version'");
  if (loaded?.value !== sampleSeedKey()) return out(false, "sample tenant not loaded at the current seed version");
  const access = await ensureSampleStaffAccess();
  if (access) log(`Sample staff accounts can now open ${access} more kitchen membership(s).`);
  const dates = [0, 1, 2].map((d) => addDays(fixtureDate, d));
  if (await upToDate(fixtureDate, dates[2]!)) return out(false, "up to date");

  const lease = await one(
    `insert into app_meta (key, value) values ($1, (now() + interval '5 minutes')::text)
     on conflict (key) do update set value = excluded.value, updated_at = now() where app_meta.value::timestamptz < now()
     returning key`,
    [LEASE_KEY],
  );
  if (!lease) return out(false, "another refresh is running");
  try {
    const daysAdded = await ensureServiceDays(dates, log);
    const fixtureOrders = await ensureFixtureOrders(fixtureDate, log);
    return out(true, "refreshed", daysAdded, fixtureOrders);
  } finally {
    await q("update app_meta set value = '-infinity', updated_at = now() where key = $1", [LEASE_KEY]);
  }
}

async function upToDate(fixtureDate: string, lastDate: string): Promise<boolean> {
  const marker = await one<{ value: string }>("select value from app_meta where key = $1", [FIXTURE_KEY]);
  if (marker?.value !== fixtureDate) return false;
  const missing = await one(
    `select 1 from vendors v where v.is_demo and v.status = 'APPROVED'
        and exists (select 1 from service_days d where d.vendor_id = v.id)
        and not exists (select 1 from service_days d where d.vendor_id = v.id and d.local_date = $1::date)
      limit 1`,
    [lastDate],
  );
  return !missing;
}

/** Adds the missing days for every sample kitchen, each a copy of the kitchen's latest day. Returns how many it added. */
async function ensureServiceDays(dates: string[], log: (m: string) => void): Promise<number> {
  const vendors = await q<{ id: string; slug: string }>("select id, slug from vendors where is_demo and status = 'APPROVED' order by slug");
  let added = 0;
  for (const v of vendors) {
    const template = await one<{ id: string; local_date: string }>(
      "select id, local_date::text as local_date from service_days where vendor_id = $1 order by local_date desc limit 1",
      [v.id],
    );
    if (!template) continue; // a sample kitchen without any day was set up that way on purpose
    const midnight = watToUtc(template.local_date, "00:00").getTime();
    const [slots, budgets, hours] = await Promise.all([
      q<{ start_at: Date; end_at: Date; total_units: number; active: boolean }>(
        "select start_at, end_at, total_units, active from pickup_slots where service_day_id = $1 order by start_at",
        [template.id],
      ),
      q<{ menu_item_id: string; total_portions: number }>(
        `select m.id as menu_item_id, coalesce(b.total_portions, m.batch_capacity * 4) as total_portions
           from menu_items m left join portion_budgets b on b.menu_item_id = m.id and b.service_day_id = $2
          where m.vendor_id = $1 and m.active and m.archived_at is null`,
        [v.id, template.id],
      ),
      q<{ station_id: string; starts_at: Date; ends_at: Date; kind: string }>(
        "select station_id, starts_at, ends_at, kind from station_availability where service_day_id = $1",
        [template.id],
      ),
    ]);
    for (const date of dates) {
      const shift = watToUtc(date, "00:00").getTime() - midnight;
      if (shift <= 0) continue; // only ever adds days after the latest one
      const made = await withTx(async (tx) => {
        const day = await one<{ id: string }>(
          "insert into service_days (vendor_id, local_date) values ($1, $2::date) on conflict (vendor_id, local_date) do nothing returning id",
          [v.id, date],
          tx,
        );
        if (!day) return false;
        for (const s of slots) {
          await q(
            "insert into pickup_slots (vendor_id, service_day_id, start_at, end_at, total_units, active) values ($1, $2, $3, $4, $5, $6)",
            [v.id, day.id, new Date(s.start_at.getTime() + shift), new Date(s.end_at.getTime() + shift), s.total_units, s.active],
            tx,
          );
        }
        for (const b of budgets) {
          await q("insert into portion_budgets (vendor_id, service_day_id, menu_item_id, total_portions) values ($1, $2, $3, $4)", [v.id, day.id, b.menu_item_id, b.total_portions], tx);
        }
        for (const h of hours) {
          await q(
            "insert into station_availability (vendor_id, station_id, service_day_id, starts_at, ends_at, kind) values ($1, $2, $3, $4, $5, $6)",
            [v.id, h.station_id, day.id, new Date(h.starts_at.getTime() + shift), new Date(h.ends_at.getTime() + shift), h.kind],
            tx,
          );
        }
        return true;
      });
      if (made) {
        added++;
        log(`Added ${date} for ${v.slug} (${slots.length} pickup windows, copied from ${template.local_date}).`);
      }
    }
  }
  return added;
}

/**
 * The planner fixture on the fixture date, once. Skipped (and marked done) when that day already has paid orders in
 * the 12:15 window, so a day the seed or real use filled is never topped up twice.
 */
async function ensureFixtureOrders(fixtureDate: string, log: (m: string) => void): Promise<number> {
  const done = await one<{ value: string }>("select value from app_meta where key = $1", [FIXTURE_KEY]);
  if (done?.value === fixtureDate) return 0;
  const mark = () =>
    q("insert into app_meta (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value, updated_at = now()", [FIXTURE_KEY, fixtureDate]);

  const vendor = await one<{ id: string }>("select id from vendors where slug = $1 and is_demo", [FIXTURE_VENDOR]);
  const slotAt = async (time: string) =>
    vendor
      ? one<{ id: string }>(
          "select s.id from pickup_slots s join service_days d on d.id = s.service_day_id where d.vendor_id = $1 and d.local_date = $2::date and s.start_at = $3 and s.active",
          [vendor.id, fixtureDate, watToUtc(fixtureDate, time)],
        )
      : null;
  const [s1215, s1300] = [await slotAt("12:15"), await slotAt("13:00")];
  if (!vendor || !s1215 || !s1300) {
    log(`Planner fixture skipped for ${fixtureDate}: the sample kitchen or its 12:15 and 13:00 windows are missing.`);
    await mark();
    return 0;
  }
  const paid = await one<{ n: number }>("select count(*)::int as n from orders where slot_id = $1 and payment_state = 'VERIFIED'", [s1215.id]);
  if ((paid?.n ?? 0) > 0) {
    await mark();
    return 0;
  }

  const menu = await q<{ id: string; name: string; version: number }>(
    "select id, name, version from menu_items where vendor_id = $1 and active and archived_at is null",
    [vendor.id],
  );
  const item = (name: string) => menu.find((m) => m.name === name);
  const jollof = item("Jollof rice & chicken");
  const fried = item("Fried rice & chicken");
  const fish = item("Grilled fish & plantain");
  const moimoi = item("Moi moi");
  const emails = [DEMO_ACCOUNTS.student.email, DEMO_ACCOUNTS.student2.email, ...[1, 2, 3, 4, 5, 6].map((i) => `tester${i}@demo.cadenro.test`)];
  const users = await q<{ id: string; email: string }>("select id, lower(email) as email from users where lower(email) = any($1::text[])", [emails]);
  const students = emails.map((e) => users.find((u) => u.email === e)?.id).filter((x): x is string => !!x);
  const kitchen = await one<{ user_id: string }>(
    "select m.user_id from vendor_memberships m join users u on u.id = m.user_id where m.vendor_id = $1 and lower(u.email) = $2",
    [vendor.id, DEMO_ACCOUNTS.kitchen.email],
  );
  if (!jollof || !fried || !fish || !moimoi || students.length < 3 || !kitchen) {
    log(`Planner fixture skipped for ${fixtureDate}: the sample menu or accounts were changed.`);
    await mark();
    return 0;
  }

  let made = 0;
  const key = (n: number, what: string) => `refresh-${fixtureDate}-${what}-${n}`;
  const pay = async (studentId: string, slotId: string, lines: Array<{ m: { id: string; version: number }; qty: number }>) => {
    const n = made;
    const hold = await createHold(studentId, { vendorId: vendor.id, slotId, items: lines.map((l) => ({ menuItemId: l.m.id, quantity: l.qty, menuVersion: l.m.version })) }, key(n, "hold"));
    const checkout = await startCheckout(studentId, hold.orderId, key(n, "co"), { provider: mockProvider });
    await settleMockTransaction(checkout.merchantReference, { outcome: "success" });
    const res = await verifyAttempt(checkout.merchantReference, { type: "SYSTEM", id: null }, "sample-refresh");
    if (res.commit !== "VERIFIED_ALLOCATED") throw new Error(`sample payment did not allocate: ${res.commit}`);
    made++;
    return hold.orderId;
  };
  // 24 jollof portions across seven orders (4+4+4+4+3+3+2): the TRD 24-portion planner fixture.
  for (const [i, qty] of [4, 4, 4, 4, 3, 3, 2].entries()) await pay(students[i % students.length]!, s1215.id, [{ m: jollof, qty }]);
  await pay(students[1 % students.length]!, s1300.id, [{ m: fried, qty: 2 }, { m: moimoi, qty: 2 }]);
  const readyOrder = await pay(students[2 % students.length]!, s1300.id, [{ m: fish, qty: 1 }]);
  const v0 = await one<{ version: number }>("select version from orders where id = $1", [readyOrder]);
  const prepping = await markPreparing(kitchen.user_id, vendor.id, readyOrder, v0!.version);
  await markReady(kitchen.user_id, vendor.id, readyOrder, prepping.version);
  await mark();
  log(`Planner fixture added for ${fixtureDate}: ${made} paid sample orders (24 jollof portions at 12:15), one marked ready.`);
  return made;
}
