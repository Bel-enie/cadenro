import { z } from "zod";
import { MANAGERS, requireVendorRole } from "@/lib/auth";
import { config } from "@/lib/config";
import { one, q, withTx } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { localDateWAT, watToUtc } from "@/lib/time";
import { audit, lockBudgets, lockSlot } from "@/modules/orders/common";

/** Public catalog reads and vendor-side menu / capacity management (F03, F04, T02, T23). */

export interface VendorCardDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  locationText: string;
  isDemo: boolean;
  salesPaused: boolean;
  itemCount: number;
  minPriceKobo: string | null;
  nextWindow: { start: string; end: string; availableUnits: number } | null;
  categories: string[];
  /** Average of reviews from collected orders; absent until the kitchen has one. */
  rating?: { average: number; count: number } | null;
}

export interface MenuItemDto {
  id: string;
  name: string;
  description: string;
  category: string;
  imagePath: string | null;
  allergenNote: string;
  priceKobo: string;
  version: number;
  prepMinutes: number;
  batchCapacity: number;
  stationId: string | null;
  active: boolean;
  archived: boolean;
}

export interface SlotDto {
  id: string;
  serviceDayId: string;
  startAt: string;
  endAt: string;
  totalUnits: number;
  heldUnits: number;
  allocatedUnits: number;
  availableUnits: number;
  active: boolean;
  bookable: boolean;
}

export interface ServiceDayDto {
  id: string;
  localDate: string;
  status: string;
  serviceEvent: string | null;
  slots: SlotDto[];
  budgets: Array<{ id: string; menuItemId: string; totalPortions: number; heldPortions: number; allocatedPortions: number; availablePortions: number }>;
}

export interface VendorPublicDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  locationText: string;
  pickupInstructions: string;
  isDemo: boolean;
  salesPaused: boolean;
  published: boolean;
  policyText: string;
  policyVersion: number;
  minLeadMinutes: number;
  graceMinutes: number;
  packingBufferMinutes: number;
  items: MenuItemDto[];
  days: ServiceDayDto[];
  asOf: string;
}

const demoFilter = () => (config().DATA_MODE === "demo" ? "true" : "false");

export async function listPublishedVendors(): Promise<VendorCardDto[]> {
  const rows = await q<{
    id: string;
    slug: string;
    name: string;
    description: string;
    location_text: string;
    is_demo: boolean;
    sales_paused: boolean;
    item_count: string;
    min_price: string | null;
    categories: string[] | null;
    next_start: Date | null;
    next_end: Date | null;
    next_available: number | null;
    rating_avg: string | null;
    rating_count: string;
  }>(
    `select v.id, v.slug, v.name, v.description, v.location_text, v.is_demo, v.sales_paused,
            (select avg(r.rating)::text from order_reviews r where r.vendor_id = v.id) as rating_avg,
            (select count(*) from order_reviews r where r.vendor_id = v.id)::text as rating_count,
            (select count(*) from menu_items m where m.vendor_id = v.id and m.active and m.archived_at is null)::text as item_count,
            (select min(price_kobo) from menu_items m where m.vendor_id = v.id and m.active and m.archived_at is null)::text as min_price,
            (select array_agg(distinct m.category order by m.category) from menu_items m where m.vendor_id = v.id and m.active and m.archived_at is null) as categories,
            ns.start_at as next_start, ns.end_at as next_end, ns.total_units - ns.held_units - ns.allocated_units as next_available
       from vendors v
       left join lateral (
         select s.start_at, s.end_at, s.total_units, s.held_units, s.allocated_units
           from pickup_slots s join service_days d on d.id = s.service_day_id
          where s.vendor_id = v.id and s.active and d.status = 'OPEN' and s.start_at > now() + make_interval(mins => v.min_lead_minutes)
            and s.total_units - s.held_units - s.allocated_units > 0
          order by s.start_at limit 1) ns on true
      where v.status = 'APPROVED' and v.published and v.is_demo = ${demoFilter()}
      order by v.name`,
  );
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    locationText: r.location_text,
    isDemo: r.is_demo,
    salesPaused: r.sales_paused,
    itemCount: Number(r.item_count),
    minPriceKobo: r.min_price,
    nextWindow: r.next_start ? { start: r.next_start.toISOString(), end: r.next_end!.toISOString(), availableUnits: r.next_available ?? 0 } : null,
    categories: r.categories ?? [],
    rating: Number(r.rating_count) > 0 ? { average: Math.round(Number(r.rating_avg) * 10) / 10, count: Number(r.rating_count) } : null,
  }));
}

type MenuItemRow = {
  id: string;
  name: string;
  description: string;
  category: string;
  image_path: string | null;
  allergen_note: string;
  price_kobo: string;
  version: number;
  prep_minutes: number;
  batch_capacity: number;
  station_id: string | null;
  active: boolean;
  archived_at: Date | null;
};

const mapItem = (m: MenuItemRow): MenuItemDto => ({
  id: m.id,
  name: m.name,
  description: m.description,
  category: m.category,
  imagePath: m.image_path,
  allergenNote: m.allergen_note,
  priceKobo: m.price_kobo,
  version: m.version,
  prepMinutes: m.prep_minutes,
  batchCapacity: m.batch_capacity,
  stationId: m.station_id,
  active: m.active,
  archived: !!m.archived_at,
});

async function loadDays(vendorId: string, fromLocalDate: string, dayCount: number, minLeadMinutes: number): Promise<ServiceDayDto[]> {
  const days = await q<{ id: string; local_date: string; status: string; service_event: string | null }>(
    "select id, local_date::text, status, service_event from service_days where vendor_id = $1 and local_date >= $2::date and local_date < $2::date + $3::int order by local_date",
    [vendorId, fromLocalDate, dayCount],
  );
  if (!days.length) return [];
  const ids = days.map((d) => d.id);
  const [slots, budgets] = await Promise.all([
    q<{ id: string; service_day_id: string; start_at: Date; end_at: Date; total_units: number; held_units: number; allocated_units: number; active: boolean; bookable: boolean }>(
      `select id, service_day_id, start_at, end_at, total_units, held_units, allocated_units, active,
              (active and start_at > now() + make_interval(mins => $2)) as bookable
         from pickup_slots where service_day_id = any($1::uuid[]) order by start_at`,
      [ids, minLeadMinutes],
    ),
    q<{ id: string; service_day_id: string; menu_item_id: string; total_portions: number; held_portions: number; allocated_portions: number }>(
      "select id, service_day_id, menu_item_id, total_portions, held_portions, allocated_portions from portion_budgets where service_day_id = any($1::uuid[])",
      [ids],
    ),
  ]);
  return days.map((d) => ({
    id: d.id,
    localDate: d.local_date,
    status: d.status,
    serviceEvent: d.service_event,
    slots: slots
      .filter((s) => s.service_day_id === d.id)
      .map((s) => ({
        id: s.id,
        serviceDayId: s.service_day_id,
        startAt: s.start_at.toISOString(),
        endAt: s.end_at.toISOString(),
        totalUnits: s.total_units,
        heldUnits: s.held_units,
        allocatedUnits: s.allocated_units,
        availableUnits: s.total_units - s.held_units - s.allocated_units,
        active: s.active,
        bookable: s.bookable && s.total_units - s.held_units - s.allocated_units > 0,
      })),
    budgets: budgets
      .filter((b) => b.service_day_id === d.id)
      .map((b) => ({ id: b.id, menuItemId: b.menu_item_id, totalPortions: b.total_portions, heldPortions: b.held_portions, allocatedPortions: b.allocated_portions, availablePortions: b.total_portions - b.held_portions - b.allocated_portions })),
  }));
}

/** Public storefront. Only published, approved vendors and active items; no private cost or staff data (T02). */
export async function getVendorBySlug(slug: string, dayCount = 3): Promise<VendorPublicDto | null> {
  const v = await one<{
    id: string; slug: string; name: string; description: string; location_text: string; pickup_instructions: string; is_demo: boolean; sales_paused: boolean; published: boolean;
    policy_text: string; policy_version: number; min_lead_minutes: number; grace_minutes: number; packing_buffer_minutes: number;
  }>(`select * from vendors where slug = $1 and status = 'APPROVED' and published and is_demo = ${demoFilter()}`, [slug]);
  if (!v) return null;
  const items = await q<MenuItemRow>("select * from menu_items where vendor_id = $1 and active and archived_at is null order by category, name", [v.id]);
  const days = await loadDays(v.id, localDateWAT(), dayCount, v.min_lead_minutes);
  return {
    id: v.id, slug: v.slug, name: v.name, description: v.description, locationText: v.location_text, pickupInstructions: v.pickup_instructions, isDemo: v.is_demo,
    salesPaused: v.sales_paused, published: v.published, policyText: v.policy_text, policyVersion: v.policy_version, minLeadMinutes: v.min_lead_minutes,
    graceMinutes: v.grace_minutes, packingBufferMinutes: v.packing_buffer_minutes, items: items.map(mapItem), days, asOf: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Vendor management (owner/manager only; every write audited)
// ---------------------------------------------------------------------------
export interface VendorAdminDto extends Omit<VendorPublicDto, "items" | "days"> {
  status: string;
  items: MenuItemDto[];
  stations: Array<{ id: string; name: string; active: boolean }>;
  staff: Array<{ userId: string; email: string; displayName: string; role: string }>;
  days: ServiceDayDto[];
}

export async function getVendorAdmin(vendorId: string, dayCount = 7): Promise<VendorAdminDto | null> {
  const v = await one<{
    id: string; slug: string; name: string; description: string; location_text: string; pickup_instructions: string; is_demo: boolean; sales_paused: boolean; published: boolean; status: string;
    policy_text: string; policy_version: number; min_lead_minutes: number; grace_minutes: number; packing_buffer_minutes: number;
  }>("select * from vendors where id = $1", [vendorId]);
  if (!v) return null;
  const [items, stations, staff, days] = await Promise.all([
    q<MenuItemRow>("select * from menu_items where vendor_id = $1 and archived_at is null order by category, name", [vendorId]),
    q<{ id: string; name: string; active: boolean }>("select id, name, active from kitchen_stations where vendor_id = $1 order by name", [vendorId]),
    q<{ user_id: string; email: string; display_name: string; role: string }>(
      "select m.user_id, u.email, u.display_name, m.role from vendor_memberships m join users u on u.id = m.user_id where m.vendor_id = $1 and m.status = 'ACTIVE' order by m.role, u.display_name",
      [vendorId],
    ),
    loadDays(vendorId, localDateWAT(), dayCount, v.min_lead_minutes),
  ]);
  return {
    id: v.id, slug: v.slug, name: v.name, description: v.description, locationText: v.location_text, pickupInstructions: v.pickup_instructions, isDemo: v.is_demo, salesPaused: v.sales_paused,
    published: v.published, status: v.status, policyText: v.policy_text, policyVersion: v.policy_version, minLeadMinutes: v.min_lead_minutes, graceMinutes: v.grace_minutes,
    packingBufferMinutes: v.packing_buffer_minutes, items: items.map(mapItem), stations, staff: staff.map((s) => ({ userId: s.user_id, email: s.email, displayName: s.display_name, role: s.role })),
    days, asOf: new Date().toISOString(),
  };
}

export const menuItemSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).default(""),
  category: z.string().trim().min(1).max(40).default("Meals"),
  allergenNote: z.string().trim().max(300).default(""),
  priceKobo: z.string().regex(/^[1-9]\d{0,7}$/, "Price must be a whole number of kobo"),
  prepMinutes: z.coerce.number().int().min(1).max(480),
  batchCapacity: z.coerce.number().int().min(1).max(1000),
  stationId: z.uuid().nullable().default(null),
  active: z.coerce.boolean().default(true),
});

export async function createMenuItem(actorId: string, vendorId: string, raw: unknown): Promise<MenuItemDto> {
  await requireVendorRole(actorId, vendorId, MANAGERS);
  const p = menuItemSchema.safeParse(raw);
  if (!p.success) throw new DomainError("VALIDATION_ERROR", p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const d = p.data;
  return withTx(async (tx) => {
    const row = await one(
      `insert into menu_items (vendor_id, station_id, name, description, category, allergen_note, price_kobo, prep_minutes, batch_capacity, active)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning *`,
      [vendorId, d.stationId, d.name, d.description, d.category, d.allergenNote, d.priceKobo, d.prepMinutes, d.batchCapacity, d.active],
      tx,
    );
    await audit(tx, { actor: { type: "STAFF", id: actorId }, vendorId, action: "menu.create", objectType: "menu_item", objectId: (row as { id: string }).id });
    return mapItem(row as MenuItemRow);
  }).catch((err) => {
    if ((err as { code?: string }).code === "23503") throw new DomainError("VALIDATION_ERROR", "That station does not belong to this vendor.");
    throw err;
  });
}

/** Any change to a menu item bumps its version, so existing carts must re-quote (T02). */
export async function updateMenuItem(actorId: string, vendorId: string, itemId: string, expectedVersion: number, raw: unknown): Promise<MenuItemDto> {
  await requireVendorRole(actorId, vendorId, MANAGERS);
  const p = menuItemSchema.partial().safeParse(raw);
  if (!p.success) throw new DomainError("VALIDATION_ERROR", p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const d = p.data;
  return withTx(async (tx) => {
    const cur = await one<{ version: number }>("select version from menu_items where id = $1 and vendor_id = $2 and archived_at is null for update", [itemId, vendorId], tx);
    if (!cur) throw new DomainError("NOT_FOUND", "Menu item not found.");
    if (cur.version !== expectedVersion) throw new DomainError("STALE_VERSION", "This item changed since you loaded it. Refresh and try again.");
    const row = await one(
      `update menu_items set name = coalesce($3, name), description = coalesce($4, description), category = coalesce($5, category), allergen_note = coalesce($6, allergen_note),
              price_kobo = coalesce($7::bigint, price_kobo), prep_minutes = coalesce($8, prep_minutes), batch_capacity = coalesce($9, batch_capacity),
              station_id = case when $10::boolean then $11::uuid else station_id end, active = coalesce($12, active), version = version + 1, updated_at = now()
        where id = $1 and vendor_id = $2 returning *`,
      [itemId, vendorId, d.name ?? null, d.description ?? null, d.category ?? null, d.allergenNote ?? null, d.priceKobo ?? null, d.prepMinutes ?? null, d.batchCapacity ?? null, "stationId" in d, d.stationId ?? null, d.active ?? null],
      tx,
    );
    await audit(tx, { actor: { type: "STAFF", id: actorId }, vendorId, action: "menu.update", objectType: "menu_item", objectId: itemId, metadata: { fields: Object.keys(d) } });
    return mapItem(row as MenuItemRow);
  });
}

export async function archiveMenuItem(actorId: string, vendorId: string, itemId: string): Promise<void> {
  await requireVendorRole(actorId, vendorId, MANAGERS);
  await withTx(async (tx) => {
    const rows = await q("update menu_items set active = false, archived_at = now(), version = version + 1, updated_at = now() where id = $1 and vendor_id = $2 and archived_at is null returning id", [itemId, vendorId], tx);
    if (!rows.length) throw new DomainError("NOT_FOUND", "Menu item not found.");
    await audit(tx, { actor: { type: "STAFF", id: actorId }, vendorId, action: "menu.archive", objectType: "menu_item", objectId: itemId });
  });
}

export const serviceDaySchema = z.object({
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  openLocal: z.string().regex(/^\d{2}:\d{2}$/),
  closeLocal: z.string().regex(/^\d{2}:\d{2}$/),
  slotMinutes: z.coerce.number().int().min(5).max(120),
  unitsPerSlot: z.coerce.number().int().min(0).max(1000),
  portionsPerItem: z.coerce.number().int().min(0).max(10000),
  kitchenOpenLocal: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  serviceEvent: z.string().trim().max(80).optional(),
});

/** Creates a service day with evenly spaced pickup windows, portion budgets for every active item, and station availability. */
export async function createServiceDay(actorId: string, vendorId: string, raw: unknown): Promise<string> {
  await requireVendorRole(actorId, vendorId, MANAGERS);
  const p = serviceDaySchema.safeParse(raw);
  if (!p.success) throw new DomainError("VALIDATION_ERROR", p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const d = p.data;
  const open = watToUtc(d.localDate, d.openLocal);
  const close = watToUtc(d.localDate, d.closeLocal);
  if (close <= open) throw new DomainError("VALIDATION_ERROR", "Closing time must be after opening time.");
  if ((close.getTime() - open.getTime()) / 60_000 / d.slotMinutes > 96) throw new DomainError("VALIDATION_ERROR", "Too many pickup windows for one day.");
  const kitchenOpen = d.kitchenOpenLocal ? watToUtc(d.localDate, d.kitchenOpenLocal) : new Date(open.getTime() - 3 * 3600_000);
  return withTx(async (tx) => {
    const day = await one<{ id: string }>(
      "insert into service_days (vendor_id, local_date, service_event) values ($1, $2::date, $3) on conflict (vendor_id, local_date) do nothing returning id",
      [vendorId, d.localDate, d.serviceEvent || null],
      tx,
    );
    if (!day) throw new DomainError("VALIDATION_ERROR", "A service day already exists for that date. Edit it instead.");
    for (let t = open.getTime(); t + d.slotMinutes * 60_000 <= close.getTime(); t += d.slotMinutes * 60_000) {
      await q("insert into pickup_slots (vendor_id, service_day_id, start_at, end_at, total_units) values ($1, $2, $3, $4, $5)", [vendorId, day.id, new Date(t), new Date(t + d.slotMinutes * 60_000), d.unitsPerSlot], tx);
    }
    const items = await q<{ id: string }>("select id from menu_items where vendor_id = $1 and active and archived_at is null", [vendorId], tx);
    for (const it of items) await q("insert into portion_budgets (vendor_id, service_day_id, menu_item_id, total_portions) values ($1, $2, $3, $4)", [vendorId, day.id, it.id, d.portionsPerItem], tx);
    const stations = await q<{ id: string }>("select id from kitchen_stations where vendor_id = $1 and active", [vendorId], tx);
    for (const st of stations) await q("insert into station_availability (vendor_id, station_id, service_day_id, starts_at, ends_at) values ($1, $2, $3, $4, $5)", [vendorId, st.id, day.id, kitchenOpen, close], tx);
    await audit(tx, { actor: { type: "STAFF", id: actorId }, vendorId, action: "service_day.create", objectType: "service_day", objectId: day.id, metadata: { localDate: d.localDate } });
    return day.id;
  });
}

/** T23: capacity can never drop below what is already held or allocated. */
export async function updateSlotCapacity(actorId: string, vendorId: string, slotId: string, totalUnits: number, active?: boolean): Promise<SlotDto> {
  await requireVendorRole(actorId, vendorId, MANAGERS);
  if (!Number.isInteger(totalUnits) || totalUnits < 0 || totalUnits > 1000) throw new DomainError("VALIDATION_ERROR", "Units must be a whole number between 0 and 1000.");
  return withTx(async (tx) => {
    const slot = await lockSlot(tx, slotId);
    if (!slot || slot.vendor_id !== vendorId) throw new DomainError("NOT_FOUND", "Pickup window not found.");
    const committed = slot.held_units + slot.allocated_units;
    if (totalUnits < committed) throw new DomainError("CAPACITY_CONFLICT", `${committed} unit(s) are already reserved or paid for in this window; capacity cannot go below that.`, { committed });
    if (active === false && committed > 0) throw new DomainError("CAPACITY_CONFLICT", "This window has reservations or paid orders; it cannot be closed.", { committed });
    const row = await one<{ id: string; service_day_id: string; start_at: Date; end_at: Date; total_units: number; held_units: number; allocated_units: number; active: boolean }>(
      "update pickup_slots set total_units = $2, active = coalesce($3, active), updated_at = now() where id = $1 returning *",
      [slotId, totalUnits, active ?? null],
      tx,
    );
    await audit(tx, { actor: { type: "STAFF", id: actorId }, vendorId, action: "slot.update", objectType: "pickup_slot", objectId: slotId, metadata: { totalUnits, active } });
    const r = row!;
    return { id: r.id, serviceDayId: r.service_day_id, startAt: r.start_at.toISOString(), endAt: r.end_at.toISOString(), totalUnits: r.total_units, heldUnits: r.held_units, allocatedUnits: r.allocated_units, availableUnits: r.total_units - r.held_units - r.allocated_units, active: r.active, bookable: r.active };
  });
}

export async function updatePortionBudget(actorId: string, vendorId: string, budgetId: string, totalPortions: number): Promise<void> {
  await requireVendorRole(actorId, vendorId, MANAGERS);
  if (!Number.isInteger(totalPortions) || totalPortions < 0 || totalPortions > 10000) throw new DomainError("VALIDATION_ERROR", "Portions must be a whole number between 0 and 10000.");
  await withTx(async (tx) => {
    const [b] = await lockBudgets(tx, [budgetId]);
    if (!b || b.vendor_id !== vendorId) throw new DomainError("NOT_FOUND", "Portion budget not found.");
    const committed = b.held_portions + b.allocated_portions;
    if (totalPortions < committed) throw new DomainError("CAPACITY_CONFLICT", `${committed} portion(s) are already reserved or paid for; the budget cannot go below that.`, { committed });
    await q("update portion_budgets set total_portions = $2, updated_at = now() where id = $1", [budgetId, totalPortions], tx);
    await audit(tx, { actor: { type: "STAFF", id: actorId }, vendorId, action: "budget.update", objectType: "portion_budget", objectId: budgetId, metadata: { totalPortions } });
  });
}

export const vendorSettingsSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  description: z.string().trim().max(600).optional(),
  locationText: z.string().trim().min(1).max(200).optional(),
  pickupInstructions: z.string().trim().max(600).optional(),
  policyText: z.string().trim().max(2000).optional(),
  packingBufferMinutes: z.coerce.number().int().min(0).max(120).optional(),
  minLeadMinutes: z.coerce.number().int().min(0).max(1440).optional(),
  graceMinutes: z.coerce.number().int().min(0).max(240).optional(),
  published: z.coerce.boolean().optional(),
  salesPaused: z.coerce.boolean().optional(),
});

export async function updateVendorSettings(actorId: string, vendorId: string, raw: unknown): Promise<void> {
  await requireVendorRole(actorId, vendorId, MANAGERS);
  const p = vendorSettingsSchema.safeParse(raw);
  if (!p.success) throw new DomainError("VALIDATION_ERROR", p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const d = p.data;
  await withTx(async (tx) => {
    const v = await one<{ status: string; policy_text: string }>("select status, policy_text from vendors where id = $1 for update", [vendorId], tx);
    if (!v) throw new DomainError("NOT_FOUND", "Vendor not found.");
    if (d.published && v.status !== "APPROVED") throw new DomainError("INVALID_TRANSITION", "This vendor must be approved by Cadenro before publishing.");
    const policyChanged = d.policyText !== undefined && d.policyText !== v.policy_text;
    await q(
      `update vendors set name = coalesce($2, name), description = coalesce($3, description), location_text = coalesce($4, location_text), pickup_instructions = coalesce($5, pickup_instructions),
              policy_text = coalesce($6, policy_text), policy_version = policy_version + case when $7::boolean then 1 else 0 end,
              packing_buffer_minutes = coalesce($8, packing_buffer_minutes), min_lead_minutes = coalesce($9, min_lead_minutes), grace_minutes = coalesce($10, grace_minutes),
              published = coalesce($11, published), sales_paused = coalesce($12, sales_paused), updated_at = now()
        where id = $1`,
      [vendorId, d.name ?? null, d.description ?? null, d.locationText ?? null, d.pickupInstructions ?? null, d.policyText ?? null, policyChanged, d.packingBufferMinutes ?? null, d.minLeadMinutes ?? null, d.graceMinutes ?? null, d.published ?? null, d.salesPaused ?? null],
      tx,
    );
    await audit(tx, { actor: { type: "STAFF", id: actorId }, vendorId, action: "vendor.settings", objectType: "vendor", objectId: vendorId, metadata: { fields: Object.keys(d) } });
  });
}

export async function createStation(actorId: string, vendorId: string, name: string): Promise<string> {
  await requireVendorRole(actorId, vendorId, MANAGERS);
  const n = name.trim();
  if (n.length < 1 || n.length > 60) throw new DomainError("VALIDATION_ERROR", "Station name must be 1–60 characters.");
  return withTx(async (tx) => {
    const row = await one<{ id: string }>("insert into kitchen_stations (vendor_id, name) values ($1, $2) returning id", [vendorId, n], tx);
    await audit(tx, { actor: { type: "STAFF", id: actorId }, vendorId, action: "station.create", objectType: "kitchen_station", objectId: row!.id });
    return row!.id;
  });
}

export async function addStaffByEmail(actorId: string, vendorId: string, email: string, role: "MANAGER" | "KITCHEN" | "PICKUP"): Promise<void> {
  await requireVendorRole(actorId, vendorId, ["OWNER"]);
  if (!["MANAGER", "KITCHEN", "PICKUP"].includes(role)) throw new DomainError("VALIDATION_ERROR", "Invalid role.");
  const user = await one<{ id: string }>("select id from users where lower(email) = lower($1) and status = 'ACTIVE'", [email.trim()]);
  if (!user) throw new DomainError("NOT_FOUND", "No Cadenro account with that email. Ask them to sign up first.");
  await withTx(async (tx) => {
    await q(
      "insert into vendor_memberships (vendor_id, user_id, role) values ($1, $2, $3) on conflict (vendor_id, user_id) do update set role = excluded.role, status = 'ACTIVE'",
      [vendorId, user.id, role],
      tx,
    );
    await audit(tx, { actor: { type: "STAFF", id: actorId }, vendorId, action: "staff.add", objectType: "vendor_membership", objectId: user.id, metadata: { role } });
  });
}

export async function removeStaff(actorId: string, vendorId: string, userId: string): Promise<void> {
  await requireVendorRole(actorId, vendorId, ["OWNER"]);
  if (userId === actorId) throw new DomainError("VALIDATION_ERROR", "You cannot remove yourself.");
  await withTx(async (tx) => {
    await q("update vendor_memberships set status = 'REVOKED' where vendor_id = $1 and user_id = $2 and role <> 'OWNER'", [vendorId, userId], tx);
    await audit(tx, { actor: { type: "STAFF", id: actorId }, vendorId, action: "staff.remove", objectType: "vendor_membership", objectId: userId });
  });
}

/** Vendor self-service onboarding request: creates a PENDING vendor owned by the requester. Admin approval is separate. */
export async function requestVendorOnboarding(userId: string, raw: unknown): Promise<string> {
  const schema = z.object({ name: z.string().trim().min(2).max(80), locationText: z.string().trim().min(2).max(200), description: z.string().trim().max(600).default("") });
  const p = schema.safeParse(raw);
  if (!p.success) throw new DomainError("VALIDATION_ERROR", p.error.issues.map((i) => i.message).join("; "));
  const base = p.data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "vendor";
  return withTx(async (tx) => {
    let slug = base;
    for (let i = 2; await one("select 1 from vendors where slug = $1", [slug], tx); i++) slug = `${base}-${i}`;
    const row = await one<{ id: string }>(
      "insert into vendors (slug, name, description, location_text, is_demo, status) values ($1, $2, $3, $4, $5, 'PENDING') returning id",
      [slug, p.data.name, p.data.description, p.data.locationText, config().DATA_MODE === "demo"],
      tx,
    );
    await q("insert into vendor_memberships (vendor_id, user_id, role) values ($1, $2, 'OWNER')", [row!.id, userId], tx);
    await q("insert into kitchen_stations (vendor_id, name) values ($1, 'Main station')", [row!.id], tx);
    await audit(tx, { actor: { type: "STAFF", id: userId }, vendorId: row!.id, action: "vendor.request", objectType: "vendor", objectId: row!.id });
    return row!.id;
  });
}
