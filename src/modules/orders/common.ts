import { randomBytes } from "node:crypto";
import { one, q, type Tx } from "@/lib/db";
import { DomainError } from "@/lib/errors";

/** Shared order primitives: row types, reference generation, audited events, canonical locking, guarded counters. */

export type ActorType = "STUDENT" | "STAFF" | "SYSTEM" | "SUPPORT" | "PROVIDER";
export interface Actor {
  type: ActorType;
  id: string | null;
}
export const SYSTEM_ACTOR: Actor = { type: "SYSTEM", id: null };
export const PROVIDER_ACTOR: Actor = { type: "PROVIDER", id: null };

export type PaymentState = "UNPAID" | "PENDING" | "VERIFIED";
export type AllocationState = "NONE" | "HELD" | "ALLOCATED" | "RELEASED" | "EXCEPTION" | "RESOLVED";
export type FulfillmentState = "NOT_STARTED" | "PREPARING" | "READY" | "COLLECTED" | "EXCEPTION" | "NO_SHOW" | "CANCELLED";
export type RefundState = "NONE" | "REQUESTED" | "APPROVED" | "PENDING" | "PARTIAL" | "FULL" | "FAILED" | "REJECTED";

export interface OrderRow {
  id: string;
  public_reference: string;
  student_id: string;
  vendor_id: string;
  service_day_id: string;
  slot_id: string;
  currency: string;
  subtotal_kobo: string;
  fee_kobo: string;
  total_kobo: string;
  payment_state: PaymentState;
  allocation_state: AllocationState;
  fulfillment_state: FulfillmentState;
  refund_state: RefundState;
  promised_start: Date;
  promised_end: Date;
  policy_version: number;
  data_mode: "demo" | "pilot";
  primary_payment_attempt_id: string | null;
  verified_at: Date | null;
  preparing_at: Date | null;
  ready_at: Date | null;
  collected_at: Date | null;
  version: number;
  created_at: Date;
  updated_at: Date;
  /** MEAL for a student's order; EVENT for an accepted catering quotation (db/migrations/0006_events.sql). */
  kind: "MEAL" | "EVENT";
  event_request_id: string | null;
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  vendor_id: string;
  menu_item_id: string;
  portion_budget_id: string;
  name_snapshot: string;
  unit_price_kobo: string;
  quantity: number;
  line_total_kobo: string;
  menu_version: number;
  prep_minutes: number;
  batch_capacity: number;
}

export interface ReservationRow {
  id: string;
  order_id: string;
  slot_id: string;
  state: "HELD" | "CONVERTED" | "RELEASED";
  expires_at: Date;
  release_reason: string | null;
  created_at: Date;
  resolved_at: Date | null;
}

export interface SlotRow {
  id: string;
  vendor_id: string;
  service_day_id: string;
  start_at: Date;
  end_at: Date;
  total_units: number;
  held_units: number;
  allocated_units: number;
  active: boolean;
}

export interface BudgetRow {
  id: string;
  vendor_id: string;
  service_day_id: string;
  menu_item_id: string;
  total_portions: number;
  held_portions: number;
  allocated_portions: number;
}

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** Human-readable, unguessable order reference such as CDN-7K2Q-M9XA. */
export function newPublicReference(): string {
  const bytes = randomBytes(8);
  let s = "";
  for (let i = 0; i < 8; i++) s += CROCKFORD[bytes[i]! % 32];
  return `CDN-${s.slice(0, 4)}-${s.slice(4)}`;
}

export async function recordStatusEvent(
  tx: Tx,
  e: {
    orderId: string;
    domain: "PAYMENT" | "ALLOCATION" | "FULFILLMENT" | "REFUND";
    from: string | null;
    to: string;
    actor: Actor;
    reason?: string;
    correlationId?: string;
  },
): Promise<void> {
  await q(
    `insert into order_status_events (order_id, domain, from_state, to_state, actor_type, actor_id, reason, correlation_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [e.orderId, e.domain, e.from, e.to, e.actor.type, e.actor.id, e.reason ?? null, e.correlationId ?? null],
    tx,
  );
}

export async function audit(
  tx: Tx,
  e: { actor: Actor; vendorId?: string | null; action: string; objectType: string; objectId?: string | null; metadata?: Record<string, unknown>; correlationId?: string },
): Promise<void> {
  await q(
    `insert into audit_logs (actor_type, actor_id, vendor_id, action, object_type, object_id, metadata, correlation_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [e.actor.type, e.actor.id, e.vendorId ?? null, e.action, e.objectType, e.objectId ?? null, JSON.stringify(e.metadata ?? {}), e.correlationId ?? null],
    tx,
  );
}

export async function enqueueOutbox(tx: Tx, aggregateType: string, aggregateId: string, eventType: string, payload: Record<string, unknown> = {}): Promise<void> {
  await q("insert into outbox_events (aggregate_type, aggregate_id, event_type, payload) values ($1, $2, $3, $4)", [
    aggregateType,
    aggregateId,
    eventType,
    JSON.stringify(payload),
  ], tx);
}

export async function openSupportCase(
  tx: Tx,
  c: {
    vendorId: string | null;
    orderId: string | null;
    paymentAttemptId?: string | null;
    type: string;
    severity: "LOW" | "MEDIUM" | "HIGH";
    summary: string;
    dedupeKey: string;
  },
): Promise<string | null> {
  const row = await one<{ id: string }>(
    `insert into support_cases (vendor_id, order_id, payment_attempt_id, type, severity, summary, dedupe_key)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (dedupe_key) do nothing returning id`,
    [c.vendorId, c.orderId, c.paymentAttemptId ?? null, c.type, c.severity, c.summary, c.dedupeKey],
    tx,
  );
  return row?.id ?? null;
}

// ---------------------------------------------------------------------------
// Canonical locking: order -> reservation -> service day -> slot -> portion budgets (sorted by id)
// ---------------------------------------------------------------------------
export async function lockOrder(tx: Tx, orderId: string): Promise<OrderRow | undefined> {
  return one<OrderRow>("select * from orders where id = $1 for update", [orderId], tx);
}

export async function lockLatestReservation(tx: Tx, orderId: string): Promise<ReservationRow | undefined> {
  return one<ReservationRow>(
    "select * from reservations where order_id = $1 order by (state = 'HELD') desc, created_at desc limit 1 for update",
    [orderId],
    tx,
  );
}

export async function lockServiceDay(tx: Tx, serviceDayId: string): Promise<{ id: string; vendor_id: string; status: string; local_date: string } | undefined> {
  return one("select id, vendor_id, status, local_date::text from service_days where id = $1 for update", [serviceDayId], tx);
}

export async function lockSlot(tx: Tx, slotId: string): Promise<SlotRow | undefined> {
  return one<SlotRow>("select * from pickup_slots where id = $1 for update", [slotId], tx);
}

export async function lockBudgets(tx: Tx, budgetIds: string[]): Promise<BudgetRow[]> {
  if (!budgetIds.length) return [];
  return q<BudgetRow>("select * from portion_budgets where id = any($1::uuid[]) order by id for update", [budgetIds], tx);
}

export interface OrderGraph {
  order: OrderRow;
  reservation: ReservationRow | undefined;
  slot: SlotRow;
  items: OrderItemRow[];
  budgets: BudgetRow[];
}

export async function lockOrderGraph(tx: Tx, orderId: string): Promise<OrderGraph | undefined> {
  const order = await lockOrder(tx, orderId);
  if (!order) return undefined;
  const reservation = await lockLatestReservation(tx, orderId);
  await lockServiceDay(tx, order.service_day_id);
  const slot = await lockSlot(tx, order.slot_id);
  if (!slot) throw new Error(`order ${orderId} references missing slot`);
  const items = await q<OrderItemRow>("select * from order_items where order_id = $1 order by portion_budget_id", [orderId], tx);
  const budgets = await lockBudgets(tx, items.map((i) => i.portion_budget_id));
  return { order, reservation, slot, items, budgets };
}

// ---------------------------------------------------------------------------
// Guarded counter updates. The WHERE clause re-checks bounds; the table CHECKs are the final defence.
// ---------------------------------------------------------------------------
export async function applySlotDelta(tx: Tx, slotId: string, held: number, allocated: number): Promise<boolean> {
  const rows = await q(
    `update pickup_slots
        set held_units = held_units + $2, allocated_units = allocated_units + $3, updated_at = now()
      where id = $1 and held_units + $2 >= 0 and allocated_units + $3 >= 0
        and held_units + $2 + allocated_units + $3 <= total_units
      returning id`,
    [slotId, held, allocated],
    tx,
  );
  return rows.length === 1;
}

export async function applyBudgetDelta(tx: Tx, budgetId: string, held: number, allocated: number): Promise<boolean> {
  const rows = await q(
    `update portion_budgets
        set held_portions = held_portions + $2, allocated_portions = allocated_portions + $3, updated_at = now()
      where id = $1 and held_portions + $2 >= 0 and allocated_portions + $3 >= 0
        and held_portions + $2 + allocated_portions + $3 <= total_portions
      returning id`,
    [budgetId, held, allocated],
    tx,
  );
  return rows.length === 1;
}

/**
 * An event order uses no pickup-window places or daily portions: its capacity is the kitchen's production time,
 * checked by the planner under the service-day lock (src/modules/events/capacity.ts). Its counter moves are no-ops.
 */
const usesCounters = (g: OrderGraph) => g.order.kind !== "EVENT";

/** Moves an order's quantities from held to allocated (payment conversion). Throws on inconsistency. */
export async function convertHeldToAllocated(tx: Tx, g: OrderGraph): Promise<void> {
  if (!usesCounters(g)) return;
  const units = g.items.reduce((n, i) => n + i.quantity, 0);
  if (!(await applySlotDelta(tx, g.slot.id, -units, units))) throw new Error(`counter inconsistency converting slot ${g.slot.id}`);
  for (const item of g.items) {
    if (!(await applyBudgetDelta(tx, item.portion_budget_id, -item.quantity, item.quantity))) {
      throw new Error(`counter inconsistency converting budget ${item.portion_budget_id}`);
    }
  }
}

/** Releases an order's held quantities. Throws on inconsistency. */
export async function releaseHeld(tx: Tx, g: OrderGraph): Promise<void> {
  if (!usesCounters(g)) return;
  const units = g.items.reduce((n, i) => n + i.quantity, 0);
  if (!(await applySlotDelta(tx, g.slot.id, -units, 0))) throw new Error(`counter inconsistency releasing slot ${g.slot.id}`);
  for (const item of g.items) {
    if (!(await applyBudgetDelta(tx, item.portion_budget_id, -item.quantity, 0))) {
      throw new Error(`counter inconsistency releasing budget ${item.portion_budget_id}`);
    }
  }
}

/**
 * Tries to allocate directly (late payment). Returns false without side effects if capacity is insufficient.
 * Event orders return true here; the caller must first re-run the event capacity check (verify.ts does).
 */
export async function tryAllocateDirect(tx: Tx, g: OrderGraph): Promise<boolean> {
  if (!usesCounters(g)) return true;
  const units = g.items.reduce((n, i) => n + i.quantity, 0);
  if (g.slot.total_units - g.slot.held_units - g.slot.allocated_units < units) return false;
  for (const item of g.items) {
    const b = g.budgets.find((x) => x.id === item.portion_budget_id);
    if (!b || b.total_portions - b.held_portions - b.allocated_portions < item.quantity) return false;
  }
  if (!(await applySlotDelta(tx, g.slot.id, 0, units))) return false;
  for (const item of g.items) {
    if (!(await applyBudgetDelta(tx, item.portion_budget_id, 0, item.quantity))) throw new Error("budget allocation failed after pre-check");
  }
  return true;
}

export async function bumpOrderVersion(tx: Tx, orderId: string, expectedVersion: number, set: string, params: unknown[]): Promise<OrderRow> {
  const row = await one<OrderRow>(
    `update orders set ${set}, version = version + 1, updated_at = now() where id = $1 and version = $2 returning *`,
    [orderId, expectedVersion, ...params],
    tx,
  );
  if (!row) throw new DomainError("STALE_VERSION", "This order changed while you were working. Refresh and try again.");
  return row;
}
