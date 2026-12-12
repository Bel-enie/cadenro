import { MANAGERS, requireVendorRole } from "@/lib/auth";
import { one, q, withTx, type Tx } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { audit } from "@/modules/orders/common";
import { plan, PLANNER_ALGORITHM_VERSION, type Plan, type PlannerSnapshot, type StartedBatch } from "./planner";

/**
 * Builds a planner snapshot from canonical order data and manages vendor approval of plans.
 * Orders already PREPARING are modelled as started batches so the planner never moves work in progress.
 */

export interface SnapshotOptions {
  /** Read inside this transaction (the event capacity check runs under the service-day lock). */
  tx?: Tx;
  /** Also count orders whose capacity is held but not yet paid (live holds only). Used for the event capacity check, never for the kitchen's plan. */
  includeHeld?: boolean;
}

export async function buildSnapshot(vendorId: string, serviceDayId: string, now = new Date(), opts: SnapshotOptions = {}): Promise<PlannerSnapshot> {
  const tx = opts.tx;
  const vendor = await one<{ packing_buffer_minutes: number }>("select packing_buffer_minutes from vendors where id = $1", [vendorId], tx);
  if (!vendor) throw new DomainError("NOT_FOUND", "Vendor not found.");

  const [lines, preparing, items, stations, availability, bounds] = await Promise.all([
    q<{ id: string; order_id: string; public_reference: string; menu_item_id: string; quantity: number; promised_start: Date; created_at: Date }>(
      `select oi.id, oi.order_id, o.public_reference, oi.menu_item_id, oi.quantity, o.promised_start, o.created_at
         from order_items oi join orders o on o.id = oi.order_id
        where o.vendor_id = $1 and o.service_day_id = $2 and o.fulfillment_state in ('NOT_STARTED', 'PREPARING')
          and ((o.payment_state = 'VERIFIED' and o.allocation_state = 'ALLOCATED')
               or ($3::boolean and o.allocation_state = 'HELD'
                   and exists (select 1 from reservations r where r.order_id = o.id and r.state = 'HELD' and r.expires_at > now())))
        order by o.promised_start, o.created_at, oi.id`,
      [vendorId, serviceDayId, opts.includeHeld ?? false],
      tx,
    ),
    q<{ order_id: string; public_reference: string; preparing_at: Date; menu_item_id: string; prep_minutes: number; station_id: string | null; item_id: string; quantity: number }>(
      `select o.id as order_id, o.public_reference, o.preparing_at, oi.menu_item_id, oi.prep_minutes, m.station_id, oi.id as item_id, oi.quantity
         from orders o join order_items oi on oi.order_id = o.id join menu_items m on m.id = oi.menu_item_id
        where o.vendor_id = $1 and o.service_day_id = $2 and o.fulfillment_state = 'PREPARING'
        order by o.preparing_at, o.id`,
      [vendorId, serviceDayId],
      tx,
    ),
    q<{ id: string; name: string; prep_minutes: number; batch_capacity: number; station_id: string | null }>(
      "select id, name, prep_minutes, batch_capacity, station_id from menu_items where vendor_id = $1 and archived_at is null",
      [vendorId],
      tx,
    ),
    q<{ id: string; name: string }>("select id, name from kitchen_stations where vendor_id = $1 and active order by id", [vendorId], tx),
    q<{ station_id: string; starts_at: Date; ends_at: Date; kind: string }>("select station_id, starts_at, ends_at, kind from station_availability where service_day_id = $1", [serviceDayId], tx),
    one<{ first_start: Date | null; last_end: Date | null }>("select min(start_at) as first_start, max(end_at) as last_end from pickup_slots where service_day_id = $1", [serviceDayId], tx),
  ]);

  const stationModels = stations.map((s) => {
    const avail = availability.filter((a) => a.station_id === s.id && a.kind === "AVAILABLE").map((a) => ({ start: a.starts_at.getTime(), end: a.ends_at.getTime() }));
    const fallback = bounds?.first_start && bounds.last_end ? [{ start: bounds.first_start.getTime() - 3 * 3600_000, end: bounds.last_end.getTime() }] : [];
    let intervals = avail.length ? avail : fallback;
    for (const b of availability.filter((a) => a.station_id === s.id && a.kind === "BLOCKED")) {
      intervals = intervals.flatMap((iv) => {
        const bs = b.starts_at.getTime();
        const be = b.ends_at.getTime();
        if (be <= iv.start || bs >= iv.end) return [iv];
        const out = [];
        if (bs > iv.start) out.push({ start: iv.start, end: bs });
        if (be < iv.end) out.push({ start: be, end: iv.end });
        return out;
      });
    }
    return { id: s.id, name: s.name, availability: intervals };
  });

  const defaultStation = stationModels[0]?.id ?? null;
  const startedBatches: StartedBatch[] = preparing.map((p) => ({
    id: `prep-${p.item_id}`,
    stationId: p.station_id ?? defaultStation ?? "unassigned",
    itemId: p.menu_item_id,
    start: p.preparing_at.getTime(),
    end: p.preparing_at.getTime() + p.prep_minutes * 60_000,
    assignments: [{ orderItemId: p.item_id, orderId: p.order_id, orderRef: p.public_reference, quantity: p.quantity }],
  }));

  return {
    now: now.getTime(),
    packingBufferMinutes: vendor.packing_buffer_minutes,
    lines: lines.map((l) => ({ orderItemId: l.id, orderId: l.order_id, orderRef: l.public_reference, itemId: l.menu_item_id, quantity: l.quantity, dueAt: l.promised_start.getTime(), createdAt: l.created_at.getTime() })),
    items: items.map((i) => ({ itemId: i.id, name: i.name, prepMinutes: i.prep_minutes, batchCapacity: i.batch_capacity, stationId: i.station_id })),
    stations: stationModels,
    startedBatches,
    readyStock: [],
  };
}

export interface PlanView {
  plan: Plan;
  approval: { status: "NONE" | "APPROVED" | "STALE"; approvedAt: string | null; approvedInputHash: string | null };
  serviceDayId: string;
  localDate: string;
}

/** The plan is recomputed from a fresh snapshot on every read; `now` is bucketed to the minute so the hash is stable within a minute. */
export async function getPlan(vendorId: string, serviceDayId: string): Promise<PlanView> {
  const day = await one<{ local_date: string }>("select local_date::text from service_days where id = $1 and vendor_id = $2", [serviceDayId, vendorId]);
  if (!day) throw new DomainError("NOT_FOUND", "Service day not found.");
  const bucketed = new Date(Math.floor(Date.now() / 60_000) * 60_000);
  const snapshot = await buildSnapshot(vendorId, serviceDayId, bucketed);
  const { now: _now, ...stableInputs } = snapshot;
  void _now;
  const computed = plan(snapshot);
  // Approval is keyed on inputs only, not the clock, so a plan does not go stale merely because a minute passed.
  const inputsOnlyHash = plan({ ...stableInputs, now: 0 }).inputHash;
  const approved = await one<{ input_hash: string; approved_at: Date }>(
    "select input_hash, approved_at from production_plans where vendor_id = $1 and service_day_id = $2 and status = 'APPROVED'",
    [vendorId, serviceDayId],
  );
  return {
    plan: { ...computed, inputHash: inputsOnlyHash },
    approval: {
      status: !approved ? "NONE" : approved.input_hash === inputsOnlyHash ? "APPROVED" : "STALE",
      approvedAt: approved?.approved_at.toISOString() ?? null,
      approvedInputHash: approved?.input_hash ?? null,
    },
    serviceDayId,
    localDate: day.local_date,
  };
}

/** T26: approval must match the current input hash; infeasible plans need an explicit acknowledgement. */
export async function approvePlan(actorId: string, vendorId: string, serviceDayId: string, inputHash: string, acknowledgeRisks: boolean): Promise<PlanView> {
  await requireVendorRole(actorId, vendorId, MANAGERS);
  const view = await getPlan(vendorId, serviceDayId);
  if (view.plan.inputHash !== inputHash) throw new DomainError("STALE_VERSION", "Paid demand changed since this plan was generated. Review the updated plan before approving.");
  if (view.plan.risks.length && !acknowledgeRisks) throw new DomainError("INVALID_TRANSITION", "This plan leaves paid portions at risk. Add station time, or acknowledge the risks explicitly to approve anyway.");
  await withTx(async (tx) => {
    await q("update production_plans set status = 'SUPERSEDED' where vendor_id = $1 and service_day_id = $2 and status = 'APPROVED'", [vendorId, serviceDayId], tx);
    await q(
      "insert into production_plans (vendor_id, service_day_id, input_hash, algorithm_version, plan, approved_by) values ($1, $2, $3, $4, $5, $6)",
      [vendorId, serviceDayId, inputHash, PLANNER_ALGORITHM_VERSION, JSON.stringify(view.plan), actorId],
      tx,
    );
    await audit(tx, { actor: { type: "STAFF", id: actorId }, vendorId, action: "plan.approve", objectType: "production_plan", objectId: serviceDayId, metadata: { inputHash, risks: view.plan.risks.length, acknowledgeRisks } });
  });
  return getPlan(vendorId, serviceDayId);
}
