/**
 * Deterministic production planner (TRD §10). Pure function: no I/O, no clock, no invented demand.
 *
 * Earliest-deadline-first batching with latest-feasible placement on explicit station lanes.
 * Paid obligations are a floor. Infeasible quantities are reported exactly, never rescheduled.
 * This is a greedy heuristic, not a globally optimal schedule.
 */

export const PLANNER_ALGORITHM_VERSION = "edf-latest-fit/1";

const MIN = 60_000;

export interface Interval {
  start: number;
  end: number;
}

export interface PlannerLine {
  orderItemId: string;
  orderId: string;
  orderRef: string;
  itemId: string;
  quantity: number;
  /** Promised pickup window start (epoch ms). */
  dueAt: number;
  createdAt: number;
}

export interface PlannerItem {
  itemId: string;
  name: string;
  prepMinutes: number;
  batchCapacity: number;
  /** null = any active station may prepare it. */
  stationId: string | null;
}

export interface PlannerStation {
  id: string;
  name: string;
  availability: Interval[];
}

export interface BatchAssignment {
  orderItemId: string;
  orderId: string;
  orderRef: string;
  quantity: number;
}

export interface StartedBatch {
  id: string;
  stationId: string;
  itemId: string;
  start: number;
  end: number;
  assignments: BatchAssignment[];
}

export interface PlannerSnapshot {
  now: number;
  packingBufferMinutes: number;
  lines: PlannerLine[];
  items: PlannerItem[];
  stations: PlannerStation[];
  /** Work already started or approved-and-started; preserved verbatim. */
  startedBatches: StartedBatch[];
  /** Vendor-confirmed usable ready portions by item. */
  readyStock: Array<{ itemId: string; quantity: number }>;
}

export interface PlannedBatch {
  id: string;
  itemId: string;
  itemName: string;
  stationId: string;
  stationName: string;
  quantity: number;
  capacity: number;
  startAt: number;
  endAt: number;
  /** Latest time the batch may finish (earliest due minus packing buffer). */
  deadline: number;
  status: "STARTED" | "PLANNED";
  assignments: BatchAssignment[];
}

export interface PlanRisk {
  id: string;
  itemId: string;
  itemName: string;
  quantity: number;
  deadline: number;
  reason: string;
  earliestPossibleFinish: number | null;
  shortfallMinutes: number | null;
  assignments: BatchAssignment[];
}

export interface Plan {
  algorithmVersion: string;
  inputHash: string;
  generatedAt: number;
  batches: PlannedBatch[];
  risks: PlanRisk[];
  summary: {
    paidPortions: number;
    alreadyInProgress: number;
    coveredByReadyStock: number;
    plannedPortions: number;
    atRiskPortions: number;
    feasible: boolean;
  };
  stations: Array<{ stationId: string; name: string; busyMinutes: number; availableMinutes: number }>;
}

// ---------------------------------------------------------------------------
// Canonical hashing (FNV-1a 64-bit over sorted-key JSON; isomorphic, no crypto dependency)
// ---------------------------------------------------------------------------
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export function fingerprint(value: unknown): string {
  let h = 0xcbf29ce484222325n;
  const s = canonical(value);
  for (let i = 0; i < s.length; i++) {
    h ^= BigInt(s.charCodeAt(i));
    h = (h * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return h.toString(16).padStart(16, "0");
}

// ---------------------------------------------------------------------------
// Interval helpers
// ---------------------------------------------------------------------------
function normalise(intervals: Interval[]): Interval[] {
  const sorted = intervals.filter((i) => i.end > i.start).sort((a, b) => a.start - b.start);
  const out: Interval[] = [];
  for (const iv of sorted) {
    const last = out[out.length - 1];
    if (last && iv.start <= last.end) last.end = Math.max(last.end, iv.end);
    else out.push({ ...iv });
  }
  return out;
}

function subtract(free: Interval[], busy: Interval): Interval[] {
  const out: Interval[] = [];
  for (const iv of free) {
    if (busy.end <= iv.start || busy.start >= iv.end) {
      out.push(iv);
      continue;
    }
    if (busy.start > iv.start) out.push({ start: iv.start, end: busy.start });
    if (busy.end < iv.end) out.push({ start: busy.end, end: iv.end });
  }
  return out;
}

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// ---------------------------------------------------------------------------
// Planner
// ---------------------------------------------------------------------------
interface Candidate {
  itemId: string;
  quantity: number;
  deadline: number;
  assignments: BatchAssignment[];
}

export function plan(snapshot: PlannerSnapshot): Plan {
  const inputHash = fingerprint(snapshot);
  const buffer = snapshot.packingBufferMinutes * MIN;
  const items = new Map(snapshot.items.map((i) => [i.itemId, i]));
  const stations = [...snapshot.stations].sort(byId);
  const stationName = new Map(stations.map((s) => [s.id, s.name]));

  // 1. Lanes: free time per station, minus started work and the past.
  const lanes = new Map<string, Interval[]>();
  const availableMinutes = new Map<string, number>();
  for (const st of stations) {
    let free = normalise(st.availability);
    availableMinutes.set(st.id, free.reduce((m, iv) => m + (iv.end - iv.start) / MIN, 0));
    for (const b of snapshot.startedBatches) if (b.stationId === st.id) free = subtract(free, b);
    lanes.set(st.id, free);
  }

  // 2. Remaining demand per paid line after started work.
  const inProgress = new Map<string, number>();
  for (const b of snapshot.startedBatches) for (const a of b.assignments) inProgress.set(a.orderItemId, (inProgress.get(a.orderItemId) ?? 0) + a.quantity);

  const lines = [...snapshot.lines]
    .sort((a, b) => a.dueAt - b.dueAt || a.createdAt - b.createdAt || (a.orderItemId < b.orderItemId ? -1 : 1))
    .map((l) => ({ ...l, remaining: Math.max(0, l.quantity - (inProgress.get(l.orderItemId) ?? 0)) }));
  const paidPortions = snapshot.lines.reduce((n, l) => n + l.quantity, 0);
  const alreadyInProgress = paidPortions - lines.reduce((n, l) => n + l.remaining, 0);

  // 3. Confirmed ready stock covers the earliest-due demand for the same item.
  const stock = new Map<string, number>();
  for (const r of snapshot.readyStock) stock.set(r.itemId, (stock.get(r.itemId) ?? 0) + r.quantity);
  let coveredByReadyStock = 0;
  for (const l of lines) {
    const avail = stock.get(l.itemId) ?? 0;
    if (avail <= 0 || l.remaining <= 0) continue;
    const take = Math.min(avail, l.remaining);
    l.remaining -= take;
    stock.set(l.itemId, avail - take);
    coveredByReadyStock += take;
  }

  // 4. Group remaining demand into batches of at most batch_capacity, filling earliest-due first.
  const candidates: Candidate[] = [];
  const risks: PlanRisk[] = [];
  const itemIds = [...new Set(lines.filter((l) => l.remaining > 0).map((l) => l.itemId))].sort();
  for (const itemId of itemIds) {
    const item = items.get(itemId);
    const group = lines.filter((l) => l.itemId === itemId && l.remaining > 0);
    if (!item) {
      risks.push({
        id: `risk-${risks.length + 1}`,
        itemId,
        itemName: "Unknown item",
        quantity: group.reduce((n, l) => n + l.remaining, 0),
        deadline: group[0]!.dueAt - buffer,
        reason: "This item has no preparation rules (prep time, batch size). Add them in the menu to plan it.",
        earliestPossibleFinish: null,
        shortfallMinutes: null,
        assignments: group.map((l) => ({ orderItemId: l.orderItemId, orderId: l.orderId, orderRef: l.orderRef, quantity: l.remaining })),
      });
      continue;
    }
    let current: Candidate | null = null;
    for (const l of group) {
      let need = l.remaining;
      while (need > 0) {
        if (!current || current.quantity >= item.batchCapacity) {
          current = { itemId, quantity: 0, deadline: l.dueAt - buffer, assignments: [] };
          candidates.push(current);
        }
        const take = Math.min(item.batchCapacity - current.quantity, need);
        current.assignments.push({ orderItemId: l.orderItemId, orderId: l.orderId, orderRef: l.orderRef, quantity: take });
        current.quantity += take;
        need -= take;
      }
    }
  }
  candidates.sort((a, b) => a.deadline - b.deadline || (a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0));

  // 5. Place each batch at the latest feasible start on a compatible lane (ties: lowest station id).
  const batches: PlannedBatch[] = snapshot.startedBatches
    .slice()
    .sort((a, b) => a.start - b.start || byId(a, b))
    .map((b) => {
      const item = items.get(b.itemId);
      return {
        id: b.id,
        itemId: b.itemId,
        itemName: item?.name ?? "Unknown item",
        stationId: b.stationId,
        stationName: stationName.get(b.stationId) ?? "Unknown station",
        quantity: b.assignments.reduce((n, a) => n + a.quantity, 0),
        capacity: item?.batchCapacity ?? 0,
        startAt: b.start,
        endAt: b.end,
        deadline: Math.min(...b.assignments.map((a) => (snapshot.lines.find((l) => l.orderItemId === a.orderItemId)?.dueAt ?? b.end) - buffer)),
        status: "STARTED" as const,
        assignments: b.assignments,
      };
    });

  let planned = 0;
  for (const c of candidates) {
    const item = items.get(c.itemId)!;
    const duration = item.prepMinutes * MIN;
    const compatible = stations.filter((st) => item.stationId === null || st.id === item.stationId);

    let best: { stationId: string; start: number } | null = null;
    for (const st of compatible) {
      for (const iv of lanes.get(st.id)!) {
        const end = Math.min(iv.end, c.deadline);
        const start = end - duration;
        if (start >= iv.start && start >= snapshot.now && (!best || start > best.start)) best = { stationId: st.id, start };
      }
    }

    if (best) {
      const placed: Interval = { start: best.start, end: best.start + duration };
      lanes.set(best.stationId, subtract(lanes.get(best.stationId)!, placed));
      batches.push({
        id: `batch-${batches.length + 1}`,
        itemId: c.itemId,
        itemName: item.name,
        stationId: best.stationId,
        stationName: stationName.get(best.stationId)!,
        quantity: c.quantity,
        capacity: item.batchCapacity,
        startAt: placed.start,
        endAt: placed.end,
        deadline: c.deadline,
        status: "PLANNED",
        assignments: c.assignments,
      });
      planned += c.quantity;
      continue;
    }

    // Infeasible: explain exactly, propose earliest finish as information only.
    let earliest: number | null = null;
    for (const st of compatible) {
      for (const iv of lanes.get(st.id)!) {
        const start = Math.max(iv.start, snapshot.now);
        if (start + duration <= iv.end && (earliest === null || start + duration < earliest)) earliest = start + duration;
      }
    }
    const shortfall = earliest === null ? null : Math.ceil((earliest - c.deadline) / MIN);
    const reason =
      compatible.length === 0
        ? `No active station is set up to prepare ${item.name}.`
        : earliest === null
          ? `No station has a free ${item.prepMinutes}-minute window from now on; ${c.quantity} portion(s) of ${item.name} cannot be prepared today without more station time.`
          : c.deadline < snapshot.now
            ? `The deadline for ${c.quantity} portion(s) of ${item.name} has already passed; the earliest a batch can finish is ${shortfall} min after it.`
            : `Not enough station time: ${c.quantity} portion(s) of ${item.name} need a ${item.prepMinutes}-minute batch finishing by the deadline, but the earliest free finish is ${shortfall} min late.`;
    risks.push({
      id: `risk-${risks.length + 1}`,
      itemId: c.itemId,
      itemName: item.name,
      quantity: c.quantity,
      deadline: c.deadline,
      reason,
      earliestPossibleFinish: earliest,
      shortfallMinutes: shortfall,
      assignments: c.assignments,
    });
  }

  // 6. Validate invariants; a violation is a planner bug, not a vendor problem.
  validate(snapshot, batches);

  const atRisk = risks.reduce((n, r) => n + r.quantity, 0);
  return {
    algorithmVersion: PLANNER_ALGORITHM_VERSION,
    inputHash,
    generatedAt: snapshot.now,
    batches,
    risks,
    summary: { paidPortions, alreadyInProgress, coveredByReadyStock, plannedPortions: planned, atRiskPortions: atRisk, feasible: atRisk === 0 },
    stations: stations.map((st) => ({
      stationId: st.id,
      name: st.name,
      busyMinutes: batches.filter((b) => b.stationId === st.id).reduce((m, b) => m + (b.endAt - b.startAt) / MIN, 0),
      availableMinutes: availableMinutes.get(st.id) ?? 0,
    })),
  };
}

function validate(snapshot: PlannerSnapshot, batches: PlannedBatch[]): void {
  const perLine = new Map<string, number>();
  for (const b of batches) {
    if (b.status === "PLANNED" && b.quantity > b.capacity) throw new Error(`planner bug: batch ${b.id} exceeds capacity`);
    if (b.status === "PLANNED" && b.startAt < snapshot.now) throw new Error(`planner bug: batch ${b.id} starts in the past`);
    if (b.status === "PLANNED" && b.endAt > b.deadline) throw new Error(`planner bug: batch ${b.id} misses its deadline`);
    for (const a of b.assignments) perLine.set(a.orderItemId, (perLine.get(a.orderItemId) ?? 0) + a.quantity);
  }
  for (const l of snapshot.lines) {
    if ((perLine.get(l.orderItemId) ?? 0) > l.quantity) throw new Error(`planner bug: line ${l.orderItemId} over-assigned`);
  }
  const byStation = new Map<string, PlannedBatch[]>();
  for (const b of batches) byStation.set(b.stationId, [...(byStation.get(b.stationId) ?? []), b]);
  for (const list of byStation.values()) {
    list.sort((a, b) => a.startAt - b.startAt);
    for (let i = 1; i < list.length; i++) {
      if (list[i]!.startAt < list[i - 1]!.endAt) throw new Error(`planner bug: overlapping batches on station ${list[i]!.stationId}`);
    }
  }
}
