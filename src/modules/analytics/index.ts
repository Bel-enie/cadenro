import { one, q } from "@/lib/db";

/** Scoped aggregates from canonical records (TRD §15). Every figure carries its data mode and as-of time. */

export interface VendorOverview {
  localDate: string;
  asOf: string;
  dataMode: string;
  /** Paid orders for the day not yet collected (to cook, cooking or ready at the counter). */
  paidOpen: { orders: number; portions: number; amountKobo: string };
  /** Paid portions not yet cooked: not started or on the stove. Ready plates are excluded. */
  paidToCookPortions: number;
  liveHolds: { orders: number; portions: number };
  preparing: number;
  ready: number;
  collectedToday: number;
  openCases: number;
  verifiedGrossTodayKobo: string;
  verifiedGrossAllKobo: string;
  refundsConfirmedAllKobo: string;
  nextDeadlines: Array<{ orderId: string; publicReference: string; promisedStart: string; portions: number; fulfillmentState: string }>;
  slotFill: Array<{ slotId: string; startAt: string; endAt: string; totalUnits: number; heldUnits: number; allocatedUnits: number }>;
}

export async function vendorOverview(vendorId: string, localDate: string, dataMode: string): Promise<VendorOverview> {
  const dayFilter = "(o.promised_start at time zone 'Africa/Lagos')::date = $2::date";
  const [paid, holds, states, cases, grossToday, grossAll, refunds, deadlines, slots] = await Promise.all([
    one<{ orders: string; portions: string; to_cook: string; amount: string }>(
      `select count(*)::text as orders, coalesce(sum(p.portions), 0)::text as portions,
              coalesce(sum(p.portions) filter (where o.fulfillment_state in ('NOT_STARTED','PREPARING')), 0)::text as to_cook,
              coalesce(sum(o.total_kobo), 0)::text as amount
         from orders o cross join lateral (select sum(quantity) as portions from order_items oi where oi.order_id = o.id) p where o.vendor_id = $1 and ${dayFilter} and o.payment_state = 'VERIFIED' and o.allocation_state = 'ALLOCATED' and o.fulfillment_state in ('NOT_STARTED','PREPARING','READY')`,
      [vendorId, localDate],
    ),
    one<{ orders: string; portions: string }>(
      `select count(*)::text as orders, coalesce(sum((select sum(quantity) from order_items oi where oi.order_id = o.id)), 0)::text as portions
         from orders o where o.vendor_id = $1 and ${dayFilter} and o.payment_state <> 'VERIFIED'
          and exists (select 1 from reservations r where r.order_id = o.id and r.state = 'HELD' and r.expires_at > now())`,
      [vendorId, localDate],
    ),
    one<{ preparing: string; ready: string; collected: string }>(
      `select count(*) filter (where o.fulfillment_state = 'PREPARING')::text as preparing,
              count(*) filter (where o.fulfillment_state = 'READY')::text as ready,
              count(*) filter (where o.fulfillment_state = 'COLLECTED')::text as collected
         from orders o where o.vendor_id = $1 and ${dayFilter}`,
      [vendorId, localDate],
    ),
    one<{ n: string }>("select count(*)::text as n from support_cases where vendor_id = $1 and state <> 'RESOLVED'", [vendorId]),
    one<{ n: string }>(
      "select coalesce(sum(amount_kobo), 0)::text as n from financial_entries where vendor_id = $1 and entry_type = 'PAYMENT_RECEIVED' and (recorded_at at time zone 'Africa/Lagos')::date = $2::date",
      [vendorId, localDate],
    ),
    one<{ n: string }>("select coalesce(sum(amount_kobo), 0)::text as n from financial_entries where vendor_id = $1 and entry_type = 'PAYMENT_RECEIVED'", [vendorId]),
    one<{ n: string }>("select coalesce(sum(amount_kobo), 0)::text as n from financial_entries where vendor_id = $1 and entry_type = 'REFUND_CONFIRMED'", [vendorId]),
    q<{ id: string; public_reference: string; promised_start: Date; portions: string; fulfillment_state: string }>(
      `select o.id, o.public_reference, o.promised_start, (select sum(quantity) from order_items oi where oi.order_id = o.id)::text as portions, o.fulfillment_state
         from orders o where o.vendor_id = $1 and ${dayFilter} and o.payment_state = 'VERIFIED' and o.allocation_state = 'ALLOCATED' and o.fulfillment_state in ('NOT_STARTED','PREPARING')
          and o.promised_end > now() order by o.promised_start limit 5`,
      [vendorId, localDate],
    ),
    q<{ id: string; start_at: Date; end_at: Date; total_units: number; held_units: number; allocated_units: number }>(
      `select s.id, s.start_at, s.end_at, s.total_units, s.held_units, s.allocated_units from pickup_slots s join service_days d on d.id = s.service_day_id
        where s.vendor_id = $1 and d.local_date = $2::date and s.active order by s.start_at`,
      [vendorId, localDate],
    ),
  ]);
  return {
    localDate,
    asOf: new Date().toISOString(),
    dataMode,
    paidOpen: { orders: Number(paid!.orders), portions: Number(paid!.portions), amountKobo: paid!.amount },
    paidToCookPortions: Number(paid!.to_cook),
    liveHolds: { orders: Number(holds!.orders), portions: Number(holds!.portions) },
    preparing: Number(states!.preparing),
    ready: Number(states!.ready),
    collectedToday: Number(states!.collected),
    openCases: Number(cases!.n),
    verifiedGrossTodayKobo: grossToday!.n,
    verifiedGrossAllKobo: grossAll!.n,
    refundsConfirmedAllKobo: refunds!.n,
    nextDeadlines: deadlines.map((d) => ({ orderId: d.id, publicReference: d.public_reference, promisedStart: d.promised_start.toISOString(), portions: Number(d.portions), fulfillmentState: d.fulfillment_state })),
    slotFill: slots.map((s) => ({ slotId: s.id, startAt: s.start_at.toISOString(), endAt: s.end_at.toISOString(), totalUnits: s.total_units, heldUnits: s.held_units, allocatedUnits: s.allocated_units })),
  };
}

export interface LedgerEntryDto {
  id: string;
  recordedAt: string;
  entryType: string;
  classification: string;
  amountKobo: string;
  orderId: string;
  publicReference: string;
  externalRef: string | null;
  merchantReference: string | null;
  mode: string | null;
  dataMode: string;
}

export interface TransactionsView {
  from: string;
  to: string;
  entries: LedgerEntryDto[];
  totals: { primaryKobo: string; excessKobo: string; unmatchedKobo: string; refundsKobo: string; netKobo: string };
  openCases: Array<{ id: string; type: string; severity: string; state: string; summary: string; orderId: string | null; publicReference: string | null; createdAt: string }>;
  refundCases: Array<{ id: string; orderId: string; publicReference: string; requestedAmountKobo: string; approvedAmountKobo: string | null; state: string; reason: string; createdAt: string }>;
}

export async function vendorTransactions(vendorId: string, fromLocal: string, toLocal: string): Promise<TransactionsView> {
  const entries = await q<{
    id: string; recorded_at: Date; entry_type: string; classification: string; amount_kobo: string; order_id: string; public_reference: string; external_ref: string | null; merchant_reference: string | null; mode: string | null; data_mode: string;
  }>(
    `select fe.id, fe.recorded_at, fe.entry_type, fe.classification, fe.amount_kobo, fe.order_id, o.public_reference, fe.external_ref, pa.merchant_reference, pa.mode, fe.data_mode
       from financial_entries fe join orders o on o.id = fe.order_id left join payment_attempts pa on pa.id = fe.payment_attempt_id
      where fe.vendor_id = $1 and (fe.recorded_at at time zone 'Africa/Lagos')::date between $2::date and $3::date
      order by fe.recorded_at desc limit 500`,
    [vendorId, fromLocal, toLocal],
  );
  const sum = (pred: (e: (typeof entries)[number]) => boolean) => entries.filter(pred).reduce((n, e) => n + BigInt(e.amount_kobo), 0n);
  const primary = sum((e) => e.entry_type === "PAYMENT_RECEIVED" && e.classification === "PRIMARY");
  const excess = sum((e) => e.entry_type === "PAYMENT_RECEIVED" && e.classification === "EXCESS");
  const unmatched = sum((e) => e.entry_type === "PAYMENT_RECEIVED" && e.classification === "UNMATCHED");
  const refunds = sum((e) => e.entry_type === "REFUND_CONFIRMED");
  const [cases, refundCases] = await Promise.all([
    q<{ id: string; type: string; severity: string; state: string; summary: string; order_id: string | null; public_reference: string | null; created_at: Date }>(
      "select c.id, c.type, c.severity, c.state, c.summary, c.order_id, o.public_reference, c.created_at from support_cases c left join orders o on o.id = c.order_id where c.vendor_id = $1 and c.state <> 'RESOLVED' order by c.created_at desc limit 100",
      [vendorId],
    ),
    q<{ id: string; order_id: string; public_reference: string; requested_amount_kobo: string; approved_amount_kobo: string | null; state: string; reason: string; created_at: Date }>(
      "select r.id, r.order_id, o.public_reference, r.requested_amount_kobo, r.approved_amount_kobo, r.state, r.reason, r.created_at from refund_cases r join orders o on o.id = r.order_id where r.vendor_id = $1 order by r.created_at desc limit 100",
      [vendorId],
    ),
  ]);
  return {
    from: fromLocal,
    to: toLocal,
    entries: entries.map((e) => ({ id: e.id, recordedAt: e.recorded_at.toISOString(), entryType: e.entry_type, classification: e.classification, amountKobo: e.amount_kobo, orderId: e.order_id, publicReference: e.public_reference, externalRef: e.external_ref, merchantReference: e.merchant_reference, mode: e.mode, dataMode: e.data_mode })),
    totals: { primaryKobo: primary.toString(), excessKobo: excess.toString(), unmatchedKobo: unmatched.toString(), refundsKobo: refunds.toString(), netKobo: (primary + excess + unmatched - refunds).toString() },
    openCases: cases.map((c) => ({ id: c.id, type: c.type, severity: c.severity, state: c.state, summary: c.summary, orderId: c.order_id, publicReference: c.public_reference, createdAt: c.created_at.toISOString() })),
    refundCases: refundCases.map((r) => ({ id: r.id, orderId: r.order_id, publicReference: r.public_reference, requestedAmountKobo: r.requested_amount_kobo, approvedAmountKobo: r.approved_amount_kobo, state: r.state, reason: r.reason, createdAt: r.created_at.toISOString() })),
  };
}

/** CSV with formula-injection escaping (T36): cells starting with = + - @ are prefixed with a single quote. */
export function toCsv(rows: Array<Record<string, string | number | null>>): string {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]!);
  const cell = (v: string | number | null) => {
    let s = v === null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(","), ...rows.map((r) => headers.map((h) => cell(r[h] ?? null)).join(","))].join("\r\n");
}

export interface HealthView {
  asOf: string;
  pendingAttempts: { count: number; oldestMinutes: number | null };
  quarantined: number;
  openCases: number;
  expiredHoldsAwaitingCleanup: number;
  outbox: { pending: number; dead: number; oldestPendingMinutes: number | null };
  paidUnallocated: number;
  readyUncollectedPastGrace: number;
  counterMismatches: number;
}

export async function systemHealth(): Promise<HealthView> {
  const row = await one<Record<string, string | null>>(
    `select
      (select count(*) from payment_attempts where status in ('CREATED','CHECKOUT_PENDING','UNKNOWN'))::text as pending,
      (select extract(epoch from now() - min(created_at)) / 60 from payment_attempts where status in ('CREATED','CHECKOUT_PENDING','UNKNOWN'))::text as pending_oldest,
      (select count(*) from payment_attempts where status = 'QUARANTINED')::text as quarantined,
      (select count(*) from support_cases where state <> 'RESOLVED')::text as cases,
      (select count(*) from reservations where state = 'HELD' and expires_at <= now())::text as expired_holds,
      (select count(*) from outbox_events where state = 'PENDING')::text as outbox_pending,
      (select count(*) from outbox_events where state = 'DEAD')::text as outbox_dead,
      (select extract(epoch from now() - min(available_at)) / 60 from outbox_events where state = 'PENDING')::text as outbox_oldest,
      (select count(*) from orders where allocation_state = 'EXCEPTION')::text as paid_unallocated,
      (select count(*) from orders o join vendors v on v.id = o.vendor_id where o.fulfillment_state = 'READY' and o.promised_end + make_interval(mins => v.grace_minutes) < now())::text as late_ready,
      (select count(*) from pickup_slots s where s.held_units <> coalesce((select sum(oi.quantity) from reservations r join orders o on o.id = r.order_id join order_items oi on oi.order_id = o.id where r.state = 'HELD' and o.slot_id = s.id), 0))::text as mismatches`,
  );
  const n = (k: string) => Number(row?.[k] ?? 0);
  const maybe = (k: string) => (row?.[k] == null ? null : Math.round(Number(row[k])));
  return {
    asOf: new Date().toISOString(),
    pendingAttempts: { count: n("pending"), oldestMinutes: maybe("pending_oldest") },
    quarantined: n("quarantined"),
    openCases: n("cases"),
    expiredHoldsAwaitingCleanup: n("expired_holds"),
    outbox: { pending: n("outbox_pending"), dead: n("outbox_dead"), oldestPendingMinutes: maybe("outbox_oldest") },
    paidUnallocated: n("paid_unallocated"),
    readyUncollectedPastGrace: n("late_ready"),
    counterMismatches: n("mismatches"),
  };
}
