import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { MANAGERS, rateLimit, requireVendorRole } from "@/lib/auth";
import { config } from "@/lib/config";
import { one, q, withTx, type Tx } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { formatNaira, koboToString, toKobo } from "@/lib/money";
import { formatDateWAT, formatWindowWAT, localDateWAT } from "@/lib/time";
import { notify, notifyVendorRoles } from "@/modules/notifications";
import { audit, enqueueOutbox, lockOrder, lockServiceDay, lockSlot, newPublicReference, recordStatusEvent, type OrderRow } from "@/modules/orders/common";
import { cancelUnpaidHold } from "@/modules/reservations";
import { checkEventFit, fitSummary, type EventFit } from "./capacity";
import { addSystemMessage } from "./messages";

/**
 * Events & catering (db/migrations/0006_events.sql).
 *
 * A customer sends a kitchen an enquiry, the two talk in a conversation tied to it, and the kitchen sends a
 * quotation: a versioned record of dishes, quantities, prices, a collection window and an expiry. Accepting the
 * live, unexpired version creates an order of kind EVENT at the quoted prices and holds the kitchen's time for it,
 * after the planner confirms the kitchen can cook it on top of everything already committed. From there the order
 * is an ordinary order: Novac checkout, server-side verification, ledger, planner, kitchen board and a single-use
 * pickup code. Nothing here marks anything paid.
 */

export const EVENT_HOLD_TTL_SECONDS = 30 * 60;
const MAX_LINES = 8;

export { CUSTOMER_LABEL, KITCHEN_LABEL, STATUS_TONE, type EventStatus } from "./labels";
import type { EventStatus } from "./labels";

// ---------------------------------------------------------------------------
// Rows and DTOs
// ---------------------------------------------------------------------------

interface RequestRow {
  id: string;
  public_reference: string;
  vendor_id: string;
  customer_id: string;
  title: string;
  event_date: string;
  guest_count: number;
  budget_kobo: string | null;
  notes: string;
  requested_items: Array<{ menuItemId: string; name: string; quantity: number }>;
  closed_reason: "DECLINED" | "CANCELLED" | null;
  closed_at: Date | null;
  data_mode: string;
  last_activity_at: Date;
  created_at: Date;
}

interface QuoteRow {
  id: string;
  request_id: string;
  version: number;
  vendor_id: string;
  service_day_id: string;
  slot_id: string;
  subtotal_kobo: string;
  terms: string;
  status: "SENT" | "ACCEPTED" | "CHANGES_REQUESTED" | "SUPERSEDED";
  expires_at: Date;
  created_by: string;
  order_id: string | null;
  created_at: Date;
}

interface QuoteItemRow {
  quote_id: string;
  menu_item_id: string;
  name_snapshot: string;
  unit_price_kobo: string;
  quantity: number;
  line_total_kobo: string;
}

export interface EventQuoteDto {
  id: string;
  version: number;
  status: QuoteRow["status"];
  expired: boolean;
  subtotalKobo: string;
  feeKobo: string;
  totalKobo: string;
  terms: string;
  expiresAt: string;
  collection: { date: string; slotId: string; startAt: string; endAt: string; label: string };
  items: Array<{ menuItemId: string; name: string; quantity: number; unitPriceKobo: string; lineTotalKobo: string }>;
  orderId: string | null;
  createdAt: string;
}

export interface EventMessageDto {
  id: string;
  side: "CUSTOMER" | "KITCHEN" | "SYSTEM";
  authorName: string | null;
  body: string;
  createdAt: string;
}

export interface EventOrderDto {
  id: string;
  reference: string;
  paymentState: string;
  allocationState: string;
  fulfillmentState: string;
  totalKobo: string;
  holdExpiresAt: string | null;
}

export interface EventSummaryDto {
  id: string;
  reference: string;
  title: string;
  eventDate: string;
  guestCount: number;
  status: EventStatus;
  vendor: { id: string; name: string; slug: string };
  customerName: string;
  liveQuote: { version: number; totalKobo: string; collectionLabel: string } | null;
  paidKobo: string | null;
  lastActivityAt: string;
}

export interface EventDetailDto extends Omit<EventSummaryDto, "liveQuote"> {
  budgetKobo: string | null;
  notes: string;
  requestedItems: Array<{ menuItemId: string; name: string; quantity: number }>;
  liveQuote: EventQuoteDto | null;
  history: EventQuoteDto[];
  order: EventOrderDto | null;
  messages: EventMessageDto[];
  createdAt: string;
  /** What the viewer may do now; the server re-checks every action. */
  can: { accept: boolean; requestChanges: boolean; cancel: boolean; quote: boolean; decline: boolean; message: boolean };
}

// ---------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------

interface OrderLite {
  id: string;
  public_reference: string;
  payment_state: string;
  allocation_state: string;
  fulfillment_state: string;
  total_kobo: string;
  hold_expires_at: Date | null;
  hold_live: boolean;
}

function deriveStatus(r: Pick<RequestRow, "closed_reason">, live: QuoteRow | undefined, order: OrderLite | undefined, now: number): EventStatus {
  if (r.closed_reason === "DECLINED") return "DECLINED";
  if (r.closed_reason === "CANCELLED") return "CANCELLED";
  if (!live) return "NEW";
  if (live.status === "CHANGES_REQUESTED") return "CHANGES_REQUESTED";
  const expired = live.expires_at.getTime() <= now;
  if (live.status === "ACCEPTED" && order) {
    if (order.payment_state === "VERIFIED") {
      if (order.allocation_state !== "ALLOCATED") return "NEEDS_ATTENTION";
      return order.fulfillment_state === "COLLECTED" ? "COMPLETED" : "CONFIRMED";
    }
    if (order.payment_state === "PENDING" || order.hold_live) return "AWAITING_PAYMENT";
    // The customer accepted but the payment window lapsed: the quotation can be accepted again until it expires.
  }
  return expired ? "QUOTE_EXPIRED" : "QUOTED";
}

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

const ORDER_LITE_SQL = `select o.id, o.public_reference, o.payment_state, o.allocation_state, o.fulfillment_state, o.total_kobo,
       r.expires_at as hold_expires_at, coalesce(r.state = 'HELD' and r.expires_at > now(), false) as hold_live
  from orders o
  left join lateral (select state, expires_at from reservations where order_id = o.id order by created_at desc limit 1) r on true
 where o.id = any($1::uuid[])`;

async function loadSummaries(where: string, params: unknown[]): Promise<EventSummaryDto[]> {
  const rows = await q<RequestRow & { vendor_name: string; vendor_slug: string; customer_name: string }>(
    `select r.*, r.event_date::text as event_date, v.name as vendor_name, v.slug as vendor_slug, u.display_name as customer_name
       from event_requests r join vendors v on v.id = r.vendor_id join users u on u.id = r.customer_id
      where ${where}
      order by r.last_activity_at desc
      limit 200`,
    params,
  );
  if (!rows.length) return [];
  const quotes = await q<QuoteRow & { start_at: Date; end_at: Date }>(
    `select qt.*, s.start_at, s.end_at from event_quotes qt join pickup_slots s on s.id = qt.slot_id
      where qt.request_id = any($1::uuid[]) and qt.status in ('SENT', 'ACCEPTED', 'CHANGES_REQUESTED')`,
    [rows.map((r) => r.id)],
  );
  const orderIds = quotes.map((qt) => qt.order_id).filter((x): x is string => !!x);
  const orders = orderIds.length ? await q<OrderLite>(ORDER_LITE_SQL, [orderIds]) : [];
  const now = Date.now();
  const fee = BigInt(config().PLATFORM_FEE_KOBO);
  return rows.map((r) => {
    const live = quotes.find((qt) => qt.request_id === r.id);
    const order = live?.order_id ? orders.find((o) => o.id === live.order_id) : undefined;
    const status = deriveStatus(r, live, order, now);
    return {
      id: r.id,
      reference: r.public_reference,
      title: r.title,
      eventDate: r.event_date,
      guestCount: r.guest_count,
      status,
      vendor: { id: r.vendor_id, name: r.vendor_name, slug: r.vendor_slug },
      customerName: r.customer_name,
      liveQuote: live
        ? { version: live.version, totalKobo: koboToString(toKobo(live.subtotal_kobo) + fee), collectionLabel: `${formatDateWAT(live.start_at)}, ${formatWindowWAT(live.start_at, live.end_at)}` }
        : null,
      paidKobo: order && order.payment_state === "VERIFIED" ? order.total_kobo : null,
      lastActivityAt: r.last_activity_at.toISOString(),
    };
  });
}

async function loadDetail(request: RequestRow, viewer: "CUSTOMER" | "KITCHEN"): Promise<EventDetailDto> {
  const [vendor, customer, quotes, items, messages] = await Promise.all([
    one<{ id: string; name: string; slug: string }>("select id, name, slug from vendors where id = $1", [request.vendor_id]),
    one<{ display_name: string }>("select display_name from users where id = $1", [request.customer_id]),
    q<QuoteRow & { start_at: Date; end_at: Date; local_date: string }>(
      `select qt.*, s.start_at, s.end_at, d.local_date::text as local_date
         from event_quotes qt join pickup_slots s on s.id = qt.slot_id join service_days d on d.id = qt.service_day_id
        where qt.request_id = $1 order by qt.version desc`,
      [request.id],
    ),
    q<QuoteItemRow>(
      "select i.* from event_quote_items i join event_quotes qt on qt.id = i.quote_id where qt.request_id = $1 order by i.name_snapshot",
      [request.id],
    ),
    q<{ id: string; author_side: EventMessageDto["side"]; author_name: string | null; body: string; created_at: Date }>(
      `select m.id, m.author_side, u.display_name as author_name, m.body, m.created_at
         from event_messages m left join users u on u.id = m.author_id
        where m.request_id = $1 order by m.created_at, m.id`,
      [request.id],
    ),
  ]);
  const live = quotes.find((qt) => qt.status !== "SUPERSEDED");
  const order = live?.order_id ? (await q<OrderLite>(ORDER_LITE_SQL, [[live.order_id]]))[0] : undefined;
  const now = Date.now();
  const status = deriveStatus(request, live, order, now);
  const fee = BigInt(config().PLATFORM_FEE_KOBO);
  const toDto = (qt: (typeof quotes)[number]): EventQuoteDto => ({
    id: qt.id,
    version: qt.version,
    status: qt.status,
    expired: qt.expires_at.getTime() <= now,
    subtotalKobo: qt.subtotal_kobo,
    feeKobo: koboToString(fee),
    totalKobo: koboToString(toKobo(qt.subtotal_kobo) + fee),
    terms: qt.terms,
    expiresAt: qt.expires_at.toISOString(),
    collection: { date: qt.local_date, slotId: qt.slot_id, startAt: qt.start_at.toISOString(), endAt: qt.end_at.toISOString(), label: `${formatDateWAT(qt.start_at)}, ${formatWindowWAT(qt.start_at, qt.end_at)}` },
    items: items
      .filter((i) => i.quote_id === qt.id)
      .map((i) => ({ menuItemId: i.menu_item_id, name: i.name_snapshot, quantity: i.quantity, unitPriceKobo: i.unit_price_kobo, lineTotalKobo: i.line_total_kobo })),
    orderId: qt.order_id,
    createdAt: qt.created_at.toISOString(),
  });
  const open = !request.closed_reason;
  const paidOrPaying = status === "AWAITING_PAYMENT" || status === "CONFIRMED" || status === "COMPLETED" || status === "NEEDS_ATTENTION";
  return {
    id: request.id,
    reference: request.public_reference,
    title: request.title,
    eventDate: request.event_date,
    guestCount: request.guest_count,
    status,
    vendor: vendor!,
    customerName: customer?.display_name ?? "Customer",
    budgetKobo: request.budget_kobo,
    notes: request.notes,
    requestedItems: request.requested_items ?? [],
    liveQuote: live ? toDto(live) : null,
    history: quotes.filter((qt) => qt !== live).map(toDto),
    order: order
      ? {
          id: order.id,
          reference: order.public_reference,
          paymentState: order.payment_state,
          allocationState: order.allocation_state,
          fulfillmentState: order.fulfillment_state,
          totalKobo: order.total_kobo,
          holdExpiresAt: order.hold_live && order.hold_expires_at ? order.hold_expires_at.toISOString() : null,
        }
      : null,
    paidKobo: order && order.payment_state === "VERIFIED" ? order.total_kobo : null,
    messages: messages.map((m) => ({ id: m.id, side: m.author_side, authorName: m.author_side === "SYSTEM" ? null : m.author_name, body: m.body, createdAt: m.created_at.toISOString() })),
    lastActivityAt: request.last_activity_at.toISOString(),
    createdAt: request.created_at.toISOString(),
    can: {
      accept: viewer === "CUSTOMER" && open && (status === "QUOTED" || status === "AWAITING_PAYMENT"),
      requestChanges: viewer === "CUSTOMER" && open && status === "QUOTED",
      cancel: viewer === "CUSTOMER" && open && !paidOrPaying,
      quote: viewer === "KITCHEN" && open && !paidOrPaying,
      decline: viewer === "KITCHEN" && open && !paidOrPaying,
      message: open,
    },
  };
}

const REQUEST_SQL = "select *, event_date::text as event_date from event_requests where id = $1";

export async function listCustomerEvents(customerId: string): Promise<EventSummaryDto[]> {
  return loadSummaries("r.customer_id = $1", [customerId]);
}

export async function getEventForCustomer(customerId: string, requestId: string): Promise<EventDetailDto | null> {
  if (!z.uuid().safeParse(requestId).success) return null;
  const r = await one<RequestRow>(REQUEST_SQL, [requestId]);
  if (!r || r.customer_id !== customerId) return null;
  return loadDetail(r, "CUSTOMER");
}

export interface VendorEventsView {
  items: EventSummaryDto[];
  counts: { needsReply: number; awaitingCustomer: number; confirmedUpcoming: number; bookedValueKobo: string };
}

export async function listVendorEvents(staffId: string, vendorId: string): Promise<VendorEventsView> {
  await requireVendorRole(staffId, vendorId, MANAGERS);
  const items = await loadSummaries("r.vendor_id = $1", [vendorId]);
  const today = localDateWAT();
  const upcomingConfirmed = items.filter((e) => e.status === "CONFIRMED" && e.eventDate >= today);
  return {
    items,
    counts: {
      needsReply: items.filter((e) => e.status === "NEW" || e.status === "CHANGES_REQUESTED").length,
      awaitingCustomer: items.filter((e) => e.status === "QUOTED" || e.status === "AWAITING_PAYMENT").length,
      confirmedUpcoming: upcomingConfirmed.length,
      bookedValueKobo: koboToString(upcomingConfirmed.reduce((n, e) => n + toKobo(e.paidKobo ?? "0"), 0n)),
    },
  };
}

export async function getEventForVendor(staffId: string, vendorId: string, requestId: string): Promise<EventDetailDto | null> {
  await requireVendorRole(staffId, vendorId, MANAGERS);
  if (!z.uuid().safeParse(requestId).success) return null;
  const r = await one<RequestRow>(REQUEST_SQL, [requestId]);
  if (!r || r.vendor_id !== vendorId) return null;
  return loadDetail(r, "KITCHEN");
}

/** Open service days ahead with their pickup windows, for the quotation's collection time. */
export async function quotableWindows(staffId: string, vendorId: string): Promise<Array<{ date: string; slots: Array<{ id: string; startAt: string; endAt: string; label: string }> }>> {
  await requireVendorRole(staffId, vendorId, MANAGERS);
  const rows = await q<{ local_date: string; id: string; start_at: Date; end_at: Date }>(
    `select d.local_date::text as local_date, s.id, s.start_at, s.end_at
       from service_days d join pickup_slots s on s.service_day_id = d.id
      where d.vendor_id = $1 and d.status = 'OPEN' and d.local_date >= $2::date and d.local_date <= $2::date + 60
        and s.active and s.start_at > now()
      order by s.start_at`,
    [vendorId, localDateWAT()],
  );
  const byDate = new Map<string, Array<{ id: string; startAt: string; endAt: string; label: string }>>();
  for (const r of rows) {
    const list = byDate.get(r.local_date) ?? [];
    list.push({ id: r.id, startAt: r.start_at.toISOString(), endAt: r.end_at.toISOString(), label: formatWindowWAT(r.start_at, r.end_at) });
    byDate.set(r.local_date, list);
  }
  return [...byDate.entries()].map(([date, slots]) => ({ date, slots }));
}

// ---------------------------------------------------------------------------
// Customer actions
// ---------------------------------------------------------------------------

const createSchema = z.object({
  vendorId: z.uuid(),
  title: z.string().trim().min(3, "Give the event a short name.").max(80),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."),
  guestCount: z.number().int().min(10, "Event orders start at 10 guests.").max(1000, "For more than 1,000 guests, contact the kitchen directly."),
  budgetNaira: z.number().int().min(1).max(1_000_000_000).nullable().optional(),
  notes: z.string().trim().max(1000).default(""),
  items: z
    .array(z.object({ menuItemId: z.uuid(), quantity: z.number().int().min(1).max(1000) }))
    .max(MAX_LINES)
    .default([])
    .refine((items) => new Set(items.map((i) => i.menuItemId)).size === items.length, "Each dish once, please."),
});

function newEventReference(): string {
  return newPublicReference().replace(/^CDN-/, "EVT-");
}

export async function createEventRequest(customerId: string, raw: unknown): Promise<{ id: string; reference: string }> {
  const parsed = createSchema.safeParse(raw);
  if (!parsed.success) throw new DomainError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Check the event details.");
  const input = parsed.data;
  const today = localDateWAT();
  const latest = localDateWAT(new Date(Date.now() + 90 * 86_400_000));
  if (input.eventDate < today) throw new DomainError("VALIDATION_ERROR", "The event date has already passed.");
  if (input.eventDate > latest) throw new DomainError("VALIDATION_ERROR", "Kitchens take event enquiries up to 90 days ahead.");
  await rateLimit(`event-request:${customerId}`, 5, 3600);
  const cfg = config();
  const vendor = await one<{ id: string; name: string; status: string; published: boolean; is_demo: boolean }>(
    "select id, name, status, published, is_demo from vendors where id = $1",
    [input.vendorId],
  );
  if (!vendor || vendor.status !== "APPROVED" || !vendor.published || vendor.is_demo !== (cfg.DATA_MODE === "demo")) {
    throw new DomainError("NOT_FOUND", "That kitchen is not taking event enquiries.");
  }
  const menu = input.items.length
    ? await q<{ id: string; name: string }>(
        "select id, name from menu_items where vendor_id = $1 and id = any($2::uuid[]) and active and archived_at is null",
        [vendor.id, input.items.map((i) => i.menuItemId)],
      )
    : [];
  if (menu.length !== input.items.length) throw new DomainError("VALIDATION_ERROR", "One of the dishes is no longer on this kitchen's menu.");
  const requested = input.items.map((i) => ({ menuItemId: i.menuItemId, name: menu.find((m) => m.id === i.menuItemId)!.name, quantity: i.quantity }));

  return withTx(async (tx) => {
    const row = (await one<{ id: string; public_reference: string }>(
      `insert into event_requests (public_reference, vendor_id, customer_id, title, event_date, guest_count, budget_kobo, notes, requested_items, data_mode)
       values ($1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10) returning id, public_reference`,
      [
        newEventReference(),
        vendor.id,
        customerId,
        input.title,
        input.eventDate,
        input.guestCount,
        input.budgetNaira ? koboToString(BigInt(input.budgetNaira) * 100n) : null,
        input.notes,
        JSON.stringify(requested),
        cfg.DATA_MODE,
      ],
      tx,
    ))!;
    if (input.notes) {
      await q("insert into event_messages (request_id, author_id, author_side, body) values ($1, $2, 'CUSTOMER', $3)", [row.id, customerId, input.notes], tx);
    }
    await addSystemMessage(tx, row.id, `Enquiry sent to ${vendor.name}: ${input.guestCount} guests on ${formatDateWAT(new Date(`${input.eventDate}T12:00:00Z`))}.`);
    await notifyVendorRoles(tx, vendor.id, MANAGERS, {
      type: "vendor.event_enquiry",
      title: `New event enquiry: ${input.title}`,
      body: `${input.guestCount} guests on ${formatDateWAT(new Date(`${input.eventDate}T12:00:00Z`))}. Reply or send a quotation.`,
      link: `/vendor/events/${row.id}`,
      dedupePrefix: `notif:event:${row.id}:new`,
    });
    await audit(tx, { actor: { type: "STUDENT", id: customerId }, vendorId: vendor.id, action: "event.request", objectType: "event_request", objectId: row.id, metadata: { guests: input.guestCount } });
    return { id: row.id, reference: row.public_reference };
  });
}

const messageSchema = z.object({ body: z.string().trim().min(1, "Write a message first.").max(1000, "Messages are limited to 1,000 characters.") });

async function postMessage(tx: Tx, request: RequestRow, side: "CUSTOMER" | "KITCHEN", authorId: string, body: string): Promise<void> {
  if (request.closed_reason) throw new DomainError("INVALID_TRANSITION", "This enquiry is closed.");
  await q("insert into event_messages (request_id, author_id, author_side, body) values ($1, $2, $3, $4)", [request.id, authorId, side, body], tx);
  await q("update event_requests set last_activity_at = now() where id = $1", [request.id], tx);
  // One alert per ten minutes of conversation, not one per message.
  const bucket = Math.floor(Date.now() / 600_000);
  const snippet = body.length > 120 ? `${body.slice(0, 117)}…` : body;
  if (side === "CUSTOMER") {
    await notifyVendorRoles(tx, request.vendor_id, MANAGERS, {
      type: "vendor.event_message",
      title: `New message about ${request.title}`,
      body: snippet,
      link: `/vendor/events/${request.id}`,
      dedupePrefix: `notif:event:${request.id}:msg:${bucket}`,
    });
  } else {
    await notify(tx, {
      recipientId: request.customer_id,
      type: "event.message",
      title: `The kitchen replied about ${request.title}`,
      body: snippet,
      link: `/app/events/${request.id}`,
      dedupeKey: `notif:event:${request.id}:msg:${bucket}:customer`,
    });
  }
}

async function lockRequest(tx: Tx, requestId: string): Promise<RequestRow | undefined> {
  if (!z.uuid().safeParse(requestId).success) return undefined;
  // NO KEY UPDATE: a concurrent message insert (key-share lock via its foreign key) must not wait on, or deadlock with, this lock.
  return one<RequestRow>(`${REQUEST_SQL} for no key update`, [requestId], tx);
}

export async function postCustomerMessage(customerId: string, requestId: string, raw: unknown): Promise<void> {
  const parsed = messageSchema.safeParse(raw);
  if (!parsed.success) throw new DomainError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Message not valid.");
  await rateLimit(`event-msg:${customerId}`, 20, 60);
  await withTx(async (tx) => {
    const r = await lockRequest(tx, requestId);
    if (!r || r.customer_id !== customerId) throw new DomainError("NOT_FOUND", "Enquiry not found.");
    await postMessage(tx, r, "CUSTOMER", customerId, parsed.data.body);
  });
}

export async function postKitchenMessage(staffId: string, vendorId: string, requestId: string, raw: unknown): Promise<void> {
  await requireVendorRole(staffId, vendorId, MANAGERS);
  const parsed = messageSchema.safeParse(raw);
  if (!parsed.success) throw new DomainError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Message not valid.");
  await rateLimit(`event-msg:${staffId}`, 20, 60);
  await withTx(async (tx) => {
    const r = await lockRequest(tx, requestId);
    if (!r || r.vendor_id !== vendorId) throw new DomainError("NOT_FOUND", "Enquiry not found.");
    await postMessage(tx, r, "KITCHEN", staffId, parsed.data.body);
  });
}

async function liveQuoteFor(tx: Tx, requestId: string): Promise<QuoteRow | undefined> {
  return one<QuoteRow>("select * from event_quotes where request_id = $1 and status in ('SENT', 'ACCEPTED', 'CHANGES_REQUESTED') for update", [requestId], tx);
}

/** The order of an accepted quotation, with whether its hold is still live. */
async function acceptedOrderState(tx: Tx, orderId: string): Promise<{ order: OrderRow; holdLive: boolean; holdExpiresAt: Date | null }> {
  const order = (await lockOrder(tx, orderId))!;
  const hold = await one<{ live: boolean; expires_at: Date }>(
    "select expires_at > now() as live, expires_at from reservations where order_id = $1 and state = 'HELD'",
    [orderId],
    tx,
  );
  return { order, holdLive: !!hold?.live && order.fulfillment_state !== "CANCELLED", holdExpiresAt: hold?.expires_at ?? null };
}

export interface AcceptResult {
  orderId: string;
  orderReference: string;
  holdExpiresAt: string;
  replayed: boolean;
}

export async function acceptQuote(customerId: string, requestId: string, quoteId: string, idempotencyKey: string): Promise<AcceptResult> {
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(idempotencyKey)) throw new DomainError("VALIDATION_ERROR", "A valid Idempotency-Key header is required.");
  if (!z.uuid().safeParse(quoteId).success) throw new DomainError("NOT_FOUND", "Quotation not found.");
  const hash = createHash("sha256").update(`${requestId}:${quoteId}`).digest("hex");
  return withTx(async (tx) => {
    await q("select pg_advisory_xact_lock(hashtext($1))", [`event-accept:${customerId}:${idempotencyKey}`], tx);
    const prior = await one<{ request_hash: string; response: AcceptResult }>(
      "select request_hash, response from idempotency_keys where scope = $1 and operation = 'event_accept' and key = $2 and expires_at > now()",
      [customerId, idempotencyKey],
      tx,
    );
    if (prior) {
      if (prior.request_hash !== hash) throw new DomainError("IDEMPOTENCY_CONFLICT", "This idempotency key was already used for a different quotation.");
      return { ...prior.response, replayed: true };
    }

    const r = await lockRequest(tx, requestId);
    if (!r || r.customer_id !== customerId) throw new DomainError("NOT_FOUND", "Enquiry not found.");
    if (r.closed_reason) throw new DomainError("INVALID_TRANSITION", "This enquiry is closed.");
    const quote = await one<QuoteRow>("select * from event_quotes where id = $1 and request_id = $2 for update", [quoteId, requestId], tx);
    if (!quote) throw new DomainError("NOT_FOUND", "Quotation not found.");
    if (quote.status === "SUPERSEDED") throw new DomainError("STALE_VERSION", "The kitchen has sent a newer quotation. Review the latest version.");
    if (quote.status === "CHANGES_REQUESTED") throw new DomainError("INVALID_TRANSITION", "You asked for changes to this quotation. Wait for the kitchen's revised version.");
    if (quote.status === "ACCEPTED" && quote.order_id) {
      const prev = await acceptedOrderState(tx, quote.order_id);
      // Already accepted and still payable (or paid): send the customer to the same order, never a second one.
      if (prev.order.payment_state !== "UNPAID" || prev.holdLive) {
        return { orderId: prev.order.id, orderReference: prev.order.public_reference, holdExpiresAt: (prev.holdExpiresAt ?? new Date()).toISOString(), replayed: true };
      }
    }
    const nowRow = (await one<{ now: Date }>("select now() as now", [], tx))!;
    if (quote.expires_at.getTime() <= nowRow.now.getTime()) throw new DomainError("INVALID_TRANSITION", "This quotation has expired. Ask the kitchen for a new one.");

    const cfg = config();
    const vendor = (await one<{ id: string; name: string; status: string; published: boolean; sales_paused: boolean; is_demo: boolean; min_lead_minutes: number; policy_version: number }>(
      "select id, name, status, published, sales_paused, is_demo, min_lead_minutes, policy_version from vendors where id = $1",
      [r.vendor_id],
      tx,
    ))!;
    if (vendor.status !== "APPROVED" || !vendor.published || vendor.is_demo !== (cfg.DATA_MODE === "demo")) throw new DomainError("NOT_FOUND", "That kitchen is not taking orders.");
    if (vendor.sales_paused) throw new DomainError("CAPACITY_CONFLICT", "The kitchen has paused orders for now. Message them before accepting.", { retryable: true });

    // The same lock order as a meal hold: service day, then slot. Every hold and verification for this day waits here.
    const day = await lockServiceDay(tx, quote.service_day_id);
    if (!day || day.status !== "OPEN") throw new DomainError("CAPACITY_CONFLICT", "The kitchen has closed that day. Ask for a revised quotation.");
    const slot = await lockSlot(tx, quote.slot_id);
    if (!slot || !slot.active) throw new DomainError("CAPACITY_CONFLICT", "That collection window is no longer offered. Ask for a revised quotation.");
    if (slot.start_at.getTime() - nowRow.now.getTime() < vendor.min_lead_minutes * 60_000) {
      throw new DomainError("CAPACITY_CONFLICT", "It is now too close to the collection time to accept. Ask the kitchen for a revised quotation.");
    }

    const lines = await q<QuoteItemRow>("select * from event_quote_items where quote_id = $1 order by menu_item_id", [quote.id], tx);
    const menu = await q<{ id: string; active: boolean; archived_at: Date | null; version: number; prep_minutes: number; batch_capacity: number }>(
      "select id, active, archived_at, version, prep_minutes, batch_capacity from menu_items where vendor_id = $1 and id = any($2::uuid[])",
      [vendor.id, lines.map((l) => l.menu_item_id)],
      tx,
    );
    for (const l of lines) {
      const m = menu.find((x) => x.id === l.menu_item_id);
      if (!m || !m.active || m.archived_at) throw new DomainError("CAPACITY_CONFLICT", `${l.name_snapshot} is no longer on the kitchen's menu. Ask for a revised quotation.`);
    }

    const fit: EventFit = await checkEventFit(tx, {
      vendorId: vendor.id,
      serviceDayId: day.id,
      dueAt: slot.start_at,
      lines: lines.map((l) => ({ menuItemId: l.menu_item_id, quantity: l.quantity })),
      now: nowRow.now,
    });
    if (!fit.fits) throw new DomainError("CAPACITY_CONFLICT", fitSummary(fit, slot.start_at), { problems: fit.problems });

    // An order line needs the day's portion budget row for the dish; an event never moves its counters.
    for (const l of lines) {
      await q(
        "insert into portion_budgets (vendor_id, service_day_id, menu_item_id, total_portions) values ($1, $2, $3, 0) on conflict (service_day_id, menu_item_id) do nothing",
        [vendor.id, day.id, l.menu_item_id],
        tx,
      );
    }
    const budgets = await q<{ id: string; menu_item_id: string }>(
      "select id, menu_item_id from portion_budgets where service_day_id = $1 and menu_item_id = any($2::uuid[])",
      [day.id, lines.map((l) => l.menu_item_id)],
      tx,
    );

    const subtotal = toKobo(quote.subtotal_kobo);
    const fee = BigInt(cfg.PLATFORM_FEE_KOBO);
    const order = (await one<{ id: string; public_reference: string }>(
      `insert into orders (public_reference, student_id, vendor_id, service_day_id, slot_id, subtotal_kobo, fee_kobo, total_kobo,
                           allocation_state, promised_start, promised_end, policy_version, data_mode, kind, event_request_id)
       values ($1, $2, $3, $4, $5, $6, $7, $8, 'HELD', $9, $10, $11, $12, 'EVENT', $13) returning id, public_reference`,
      [newPublicReference(), customerId, vendor.id, day.id, slot.id, koboToString(subtotal), koboToString(fee), koboToString(subtotal + fee), slot.start_at, slot.end_at, vendor.policy_version, cfg.DATA_MODE, r.id],
      tx,
    ))!;
    const reservation = (await one<{ expires_at: Date }>(
      "insert into reservations (order_id, slot_id, state, expires_at) values ($1, $2, 'HELD', now() + make_interval(secs => $3)) returning expires_at",
      [order.id, slot.id, EVENT_HOLD_TTL_SECONDS],
      tx,
    ))!;
    for (const l of lines) {
      const m = menu.find((x) => x.id === l.menu_item_id)!;
      await q(
        `insert into order_items (order_id, vendor_id, menu_item_id, portion_budget_id, name_snapshot, unit_price_kobo, quantity, line_total_kobo, menu_version, prep_minutes, batch_capacity)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [order.id, vendor.id, l.menu_item_id, budgets.find((b) => b.menu_item_id === l.menu_item_id)!.id, l.name_snapshot, l.unit_price_kobo, l.quantity, l.line_total_kobo, m.version, m.prep_minutes, m.batch_capacity],
        tx,
      );
    }
    await q("update event_quotes set status = 'ACCEPTED', order_id = $2 where id = $1", [quote.id, order.id], tx);
    await q("update event_requests set last_activity_at = now() where id = $1", [r.id], tx);

    const actor = { type: "STUDENT" as const, id: customerId };
    await recordStatusEvent(tx, { orderId: order.id, domain: "ALLOCATION", from: "NONE", to: "HELD", actor, reason: `event_quote_v${quote.version}_accepted` });
    await enqueueOutbox(tx, "order", order.id, "order.held", { vendorId: vendor.id });
    await audit(tx, { actor, vendorId: vendor.id, action: "event.accept", objectType: "event_quote", objectId: quote.id, metadata: { orderId: order.id, version: quote.version, totalKobo: koboToString(subtotal + fee) } });
    await addSystemMessage(
      tx,
      r.id,
      `Quotation v${quote.version} accepted (order ${order.public_reference}). The kitchen's time is held for 30 minutes while the payment is made; the booking is confirmed only when Cadenro has verified the payment with Novac.`,
      quote.id,
    );
    await notifyVendorRoles(tx, vendor.id, MANAGERS, {
      type: "vendor.event_accepted",
      title: `Quotation accepted: ${r.title}`,
      body: `Version ${quote.version}, ${formatNaira(subtotal + fee)}. Waiting for the customer's payment.`,
      link: `/vendor/events/${r.id}`,
      dedupePrefix: `notif:event:${r.id}:accepted:${order.id}`,
    });

    const result: AcceptResult = { orderId: order.id, orderReference: order.public_reference, holdExpiresAt: reservation.expires_at.toISOString(), replayed: false };
    await q("insert into idempotency_keys (scope, operation, key, request_hash, response) values ($1, 'event_accept', $2, $3, $4)", [customerId, idempotencyKey, hash, JSON.stringify(result)], tx);
    return result;
  });
}

export async function requestQuoteChanges(customerId: string, requestId: string, quoteId: string, raw: unknown): Promise<void> {
  const parsed = messageSchema.safeParse(raw);
  if (!parsed.success) throw new DomainError("VALIDATION_ERROR", "Say what you would like changed.");
  await rateLimit(`event-msg:${customerId}`, 20, 60);
  await withTx(async (tx) => {
    const r = await lockRequest(tx, requestId);
    if (!r || r.customer_id !== customerId) throw new DomainError("NOT_FOUND", "Enquiry not found.");
    const quote = await liveQuoteFor(tx, requestId);
    if (!quote || quote.id !== quoteId) throw new DomainError("STALE_VERSION", "That is not the current quotation.");
    if (quote.status !== "SENT") throw new DomainError("INVALID_TRANSITION", quote.status === "ACCEPTED" ? "You already accepted this quotation." : "Changes were already requested.");
    await q("update event_quotes set status = 'CHANGES_REQUESTED' where id = $1", [quote.id], tx);
    await postMessage(tx, r, "CUSTOMER", customerId, parsed.data.body);
    await addSystemMessage(tx, r.id, `Changes requested to quotation v${quote.version}.`, quote.id);
    await audit(tx, { actor: { type: "STUDENT", id: customerId }, vendorId: r.vendor_id, action: "event.changes_requested", objectType: "event_quote", objectId: quote.id });
  });
}

export async function cancelEventRequest(customerId: string, requestId: string): Promise<void> {
  // An accepted quotation still waiting for payment: release its hold first (refused if the payment has landed).
  const peek = await one<{ customer_id: string; order_id: string | null }>(
    "select r.customer_id, qt.order_id from event_requests r left join event_quotes qt on qt.request_id = r.id and qt.status = 'ACCEPTED' where r.id = $1",
    [requestId],
  );
  if (!peek || peek.customer_id !== customerId) throw new DomainError("NOT_FOUND", "Enquiry not found.");
  if (peek.order_id) {
    const o = await one<{ payment_state: string; fulfillment_state: string }>("select payment_state, fulfillment_state from orders where id = $1", [peek.order_id]);
    if (o && o.payment_state === "UNPAID" && o.fulfillment_state !== "CANCELLED") await cancelUnpaidHold(customerId, peek.order_id);
  }
  await withTx(async (tx) => {
    const r = await lockRequest(tx, requestId);
    if (!r || r.customer_id !== customerId) throw new DomainError("NOT_FOUND", "Enquiry not found.");
    if (r.closed_reason) return;
    const quote = await liveQuoteFor(tx, requestId);
    if (quote?.status === "ACCEPTED" && quote.order_id) {
      const s = await acceptedOrderState(tx, quote.order_id);
      if (s.order.payment_state !== "UNPAID") {
        throw new DomainError("INVALID_TRANSITION", "This booking has a payment. Ask for a cancellation from the order page so the refund is reviewed.");
      }
    }
    await q("update event_requests set closed_reason = 'CANCELLED', closed_at = now(), last_activity_at = now() where id = $1", [r.id], tx);
    await addSystemMessage(tx, r.id, "The customer cancelled this enquiry.");
    await notifyVendorRoles(tx, r.vendor_id, MANAGERS, {
      type: "vendor.event_cancelled",
      title: `Enquiry cancelled: ${r.title}`,
      body: "The customer cancelled before paying. Nothing was charged.",
      link: `/vendor/events/${r.id}`,
      dedupePrefix: `notif:event:${r.id}:cancelled`,
    });
    await audit(tx, { actor: { type: "STUDENT", id: customerId }, vendorId: r.vendor_id, action: "event.cancel", objectType: "event_request", objectId: r.id });
  });
}

// ---------------------------------------------------------------------------
// Kitchen actions
// ---------------------------------------------------------------------------

export const quoteSchema = z.object({
  slotId: z.uuid({ message: "Choose a collection window." }),
  items: z
    .array(
      z.object({
        menuItemId: z.uuid(),
        quantity: z.number().int().min(1, "Quantities start at 1.").max(1000, "Up to 1,000 portions per dish."),
        unitPriceKobo: z.number().int().min(100, "Prices start at ₦1.").max(10_000_000, "That price is too high for one portion."),
      }),
    )
    .min(1, "Add at least one dish.")
    .max(MAX_LINES)
    .refine((items) => new Set(items.map((i) => i.menuItemId)).size === items.length, "Each dish once, please."),
  terms: z.string().trim().max(500).default(""),
  validHours: z.number().int().min(1).max(168).default(48),
});

export interface QuotePreview {
  subtotalKobo: string;
  totalKobo: string;
  collectionLabel: string;
  fit: EventFit;
  summary: string;
}

interface PreparedQuote {
  input: z.infer<typeof quoteSchema>;
  slot: { id: string; service_day_id: string; start_at: Date; end_at: Date };
  lines: Array<{ menuItemId: string; name: string; quantity: number; unitPriceKobo: bigint; lineTotalKobo: bigint }>;
  subtotal: bigint;
  fit: EventFit;
}

async function prepareQuote(tx: Tx, vendorId: string, raw: unknown): Promise<PreparedQuote> {
  const parsed = quoteSchema.safeParse(raw);
  if (!parsed.success) throw new DomainError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Check the quotation.");
  const input = parsed.data;
  const vendor = (await one<{ min_lead_minutes: number }>("select min_lead_minutes from vendors where id = $1", [vendorId], tx))!;
  const slot = await one<{ id: string; service_day_id: string; start_at: Date; end_at: Date; active: boolean; day_status: string; soon: boolean }>(
    `select s.id, s.service_day_id, s.start_at, s.end_at, s.active, d.status as day_status,
            s.start_at < now() + make_interval(mins => $3) as soon
       from pickup_slots s join service_days d on d.id = s.service_day_id
      where s.id = $1 and s.vendor_id = $2`,
    [input.slotId, vendorId, vendor.min_lead_minutes],
    tx,
  );
  if (!slot) throw new DomainError("VALIDATION_ERROR", "Choose one of your own collection windows.");
  if (!slot.active || slot.day_status !== "OPEN") throw new DomainError("VALIDATION_ERROR", "That collection window is closed.");
  if (slot.soon) throw new DomainError("VALIDATION_ERROR", "That collection window is too soon. Choose a later one.");
  const menu = await q<{ id: string; name: string }>(
    "select id, name from menu_items where vendor_id = $1 and id = any($2::uuid[]) and active and archived_at is null",
    [vendorId, input.items.map((i) => i.menuItemId)],
    tx,
  );
  if (menu.length !== input.items.length) throw new DomainError("VALIDATION_ERROR", "Quote only dishes that are on your menu.");
  const lines = input.items.map((i) => {
    const unit = BigInt(i.unitPriceKobo);
    return { menuItemId: i.menuItemId, name: menu.find((m) => m.id === i.menuItemId)!.name, quantity: i.quantity, unitPriceKobo: unit, lineTotalKobo: unit * BigInt(i.quantity) };
  });
  const subtotal = lines.reduce((n, l) => n + l.lineTotalKobo, 0n);
  const fit = await checkEventFit(tx, { vendorId, serviceDayId: slot.service_day_id, dueAt: slot.start_at, lines: lines.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity })) });
  return { input, slot, lines, subtotal, fit };
}

/** Prices the quotation and runs the capacity check without saving anything. */
export async function previewQuote(staffId: string, vendorId: string, requestId: string, raw: unknown): Promise<QuotePreview> {
  await requireVendorRole(staffId, vendorId, MANAGERS);
  const r = await one<{ vendor_id: string }>("select vendor_id from event_requests where id = $1", [z.uuid().safeParse(requestId).success ? requestId : null]);
  if (!r || r.vendor_id !== vendorId) throw new DomainError("NOT_FOUND", "Enquiry not found.");
  return withTx(async (tx) => {
    const p = await prepareQuote(tx, vendorId, raw);
    const fee = BigInt(config().PLATFORM_FEE_KOBO);
    return {
      subtotalKobo: koboToString(p.subtotal),
      totalKobo: koboToString(p.subtotal + fee),
      collectionLabel: `${formatDateWAT(p.slot.start_at)}, ${formatWindowWAT(p.slot.start_at, p.slot.end_at)}`,
      fit: p.fit,
      summary: fitSummary(p.fit, p.slot.start_at),
    };
  });
}

export async function sendQuote(staffId: string, vendorId: string, requestId: string, raw: unknown): Promise<{ quoteId: string; version: number }> {
  await requireVendorRole(staffId, vendorId, MANAGERS);
  await rateLimit(`event-quote:${staffId}`, 20, 600);
  return withTx(async (tx) => {
    const r = await lockRequest(tx, requestId);
    if (!r || r.vendor_id !== vendorId) throw new DomainError("NOT_FOUND", "Enquiry not found.");
    if (r.closed_reason) throw new DomainError("INVALID_TRANSITION", "This enquiry is closed.");
    const live = await liveQuoteFor(tx, requestId);
    if (live?.status === "ACCEPTED" && live.order_id) {
      const s = await acceptedOrderState(tx, live.order_id);
      if (s.order.payment_state === "VERIFIED") throw new DomainError("INVALID_TRANSITION", "This booking is paid. Changes after payment go through the order page.");
      if (s.order.payment_state === "PENDING" || s.holdLive) {
        throw new DomainError("INVALID_TRANSITION", `The customer accepted version ${live.version} and is paying now. You can send a new version if that payment does not complete.`);
      }
    }
    const p = await prepareQuote(tx, vendorId, raw);
    if (!p.fit.fits) throw new DomainError("CAPACITY_CONFLICT", fitSummary(p.fit, p.slot.start_at), { problems: p.fit.problems });

    const version = ((await one<{ v: number }>("select coalesce(max(version), 0)::int as v from event_quotes where request_id = $1", [requestId], tx))?.v ?? 0) + 1;
    if (live) await q("update event_quotes set status = 'SUPERSEDED' where id = $1", [live.id], tx);
    const vendorLead = (await one<{ min_lead_minutes: number }>("select min_lead_minutes from vendors where id = $1", [vendorId], tx))!.min_lead_minutes;
    // A quotation cannot outlive the point where the kitchen would stop accepting it.
    const quote = (await one<{ id: string; expires_at: Date }>(
      `insert into event_quotes (request_id, version, vendor_id, service_day_id, slot_id, subtotal_kobo, terms, expires_at, created_by)
       values ($1, $2, $3, $4, $5, $6, $7, least(now() + make_interval(hours => $8), $9::timestamptz - make_interval(mins => $10)), $11)
       returning id, expires_at`,
      [requestId, version, vendorId, p.slot.service_day_id, p.slot.id, koboToString(p.subtotal), p.input.terms, p.input.validHours, p.slot.start_at, vendorLead, staffId],
      tx,
    ))!;
    for (const l of p.lines) {
      await q(
        "insert into event_quote_items (quote_id, vendor_id, menu_item_id, name_snapshot, unit_price_kobo, quantity, line_total_kobo) values ($1, $2, $3, $4, $5, $6, $7)",
        [quote.id, vendorId, l.menuItemId, l.name, koboToString(l.unitPriceKobo), l.quantity, koboToString(l.lineTotalKobo)],
        tx,
      );
    }
    const total = p.subtotal + BigInt(config().PLATFORM_FEE_KOBO);
    const summary = p.lines.map((l) => `${l.quantity} × ${l.name} at ${formatNaira(l.unitPriceKobo)}`).join(", ");
    await addSystemMessage(
      tx,
      r.id,
      `${live ? `Revised quotation v${version} replaces v${live.version}` : `Quotation v${version}`}: ${summary}. Total ${formatNaira(total)}, collection ${formatDateWAT(p.slot.start_at)}, ${formatWindowWAT(p.slot.start_at, p.slot.end_at)}.`,
      quote.id,
    );
    await q("update event_requests set last_activity_at = now() where id = $1", [r.id], tx);
    await notify(tx, {
      recipientId: r.customer_id,
      type: "event.quote",
      title: `${live ? "Revised quotation" : "Quotation"} for ${r.title}`,
      body: `${formatNaira(total)} for collection on ${formatDateWAT(p.slot.start_at)}. Review and accept it before ${formatDateWAT(quote.expires_at)}.`,
      link: `/app/events/${r.id}`,
      dedupeKey: `notif:event:${r.id}:quote:${quote.id}`,
    });
    await audit(tx, { actor: { type: "STAFF", id: staffId }, vendorId, action: "event.quote", objectType: "event_quote", objectId: quote.id, metadata: { version, subtotalKobo: koboToString(p.subtotal), supersedes: live?.id ?? null } });
    return { quoteId: quote.id, version };
  });
}

export async function declineEventRequest(staffId: string, vendorId: string, requestId: string, raw: unknown): Promise<void> {
  await requireVendorRole(staffId, vendorId, MANAGERS);
  const reason = z.object({ reason: z.string().trim().max(500).default("") }).safeParse(raw);
  if (!reason.success) throw new DomainError("VALIDATION_ERROR", "Reason too long.");
  await withTx(async (tx) => {
    const r = await lockRequest(tx, requestId);
    if (!r || r.vendor_id !== vendorId) throw new DomainError("NOT_FOUND", "Enquiry not found.");
    if (r.closed_reason) return;
    const live = await liveQuoteFor(tx, requestId);
    if (live?.status === "ACCEPTED" && live.order_id) {
      const s = await acceptedOrderState(tx, live.order_id);
      if (s.order.payment_state !== "UNPAID" || s.holdLive) throw new DomainError("INVALID_TRANSITION", "The customer has accepted and is paying, or has paid. Use the order page for cancellations.");
    }
    await q("update event_requests set closed_reason = 'DECLINED', closed_at = now(), last_activity_at = now() where id = $1", [r.id], tx);
    if (reason.data.reason) await q("insert into event_messages (request_id, author_id, author_side, body) values ($1, $2, 'KITCHEN', $3)", [r.id, staffId, reason.data.reason], tx);
    await addSystemMessage(tx, r.id, "The kitchen declined this enquiry. Nothing was charged.");
    await notify(tx, {
      recipientId: r.customer_id,
      type: "event.declined",
      title: `${r.title}: the kitchen declined`,
      body: reason.data.reason || "The kitchen cannot take this event. Nothing was charged.",
      link: `/app/events/${r.id}`,
      dedupeKey: `notif:event:${r.id}:declined`,
    });
    await audit(tx, { actor: { type: "STAFF", id: staffId }, vendorId, action: "event.decline", objectType: "event_request", objectId: r.id });
  });
}

/** A random string for client idempotency keys in server-rendered forms. */
export function eventKey(): string {
  return randomBytes(12).toString("base64url");
}

// ---------------------------------------------------------------------------
// Form data
// ---------------------------------------------------------------------------

export interface EventKitchenChoice {
  id: string;
  name: string;
  slug: string;
  items: Array<{ id: string; name: string; priceKobo: string }>;
}

/** Kitchens a customer can send an enquiry to (published, in this data mode), with their current dishes. */
export async function eventKitchens(slug?: string): Promise<EventKitchenChoice[]> {
  const demo = config().DATA_MODE === "demo";
  const vendors = await q<{ id: string; name: string; slug: string }>(
    `select id, name, slug from vendors where status = 'APPROVED' and published and is_demo = $1 and ($2::text is null or slug = $2) order by name`,
    [demo, slug ?? null],
  );
  if (!vendors.length) return [];
  const items = await q<{ id: string; vendor_id: string; name: string; price_kobo: string }>(
    "select id, vendor_id, name, price_kobo from menu_items where vendor_id = any($1::uuid[]) and active and archived_at is null order by name",
    [vendors.map((v) => v.id)],
  );
  return vendors.map((v) => ({ ...v, items: items.filter((i) => i.vendor_id === v.id).map((i) => ({ id: i.id, name: i.name, priceKobo: i.price_kobo })) }));
}

/** The kitchen's quotable dishes (owners and managers). */
export async function quotableMenu(staffId: string, vendorId: string): Promise<Array<{ id: string; name: string; priceKobo: string }>> {
  await requireVendorRole(staffId, vendorId, MANAGERS);
  const rows = await q<{ id: string; name: string; price_kobo: string }>(
    "select id, name, price_kobo from menu_items where vendor_id = $1 and active and archived_at is null order by name",
    [vendorId],
  );
  return rows.map((r) => ({ id: r.id, name: r.name, priceKobo: r.price_kobo }));
}
