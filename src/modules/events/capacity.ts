import type { Tx } from "@/lib/db";
import { formatTimeWAT } from "@/lib/time";
import { buildSnapshot } from "@/modules/planning";
import { plan, type Plan, type PlannerLine } from "@/modules/planning/planner";

/**
 * Can this kitchen cook an event on top of what it has already committed to?
 *
 * The production planner is run twice over the same snapshot of the service day: once with the kitchen's
 * commitments (paid orders, plus orders whose capacity is held while the customer pays), and once with the event
 * added, due at its collection time. The event fits only if none of its portions is at risk and no other order
 * becomes later than it already was. The answer uses the kitchen's own stations, availability, batch sizes,
 * preparation times and packing buffer, so it is exact for the data the kitchen has entered, not an estimate.
 *
 * Callers that act on the answer (accepting a quotation, allocating a late payment) run it inside the transaction
 * that holds the service-day row lock, so two events cannot both claim the same station time.
 */

export const CANDIDATE_ORDER_ID = "event-candidate";

export interface EventFitBatch {
  itemName: string;
  stationName: string;
  quantity: number;
  startAt: string;
  endAt: string;
}

export interface EventFit {
  fits: boolean;
  /** Why it does not fit, one sentence each, naming the dish, the portions and how late. Empty when it fits. */
  problems: string[];
  /** The batches the planner would cook for the event. */
  batches: EventFitBatch[];
  /** Portions of other orders already at risk before the event (shown so the kitchen sees its starting point). */
  alreadyAtRisk: number;
}

export interface EventFitInput {
  vendorId: string;
  serviceDayId: string;
  dueAt: Date;
  lines: Array<{ menuItemId: string; quantity: number }>;
  /** An order to leave out of the commitments, e.g. the event's own order when re-checking a late payment. */
  excludeOrderId?: string;
  now?: Date;
}

const atRiskExcept = (p: Plan, orderId: string) =>
  p.risks.reduce((n, r) => n + r.assignments.filter((a) => a.orderId !== orderId).reduce((m, a) => m + a.quantity, 0), 0);

export async function checkEventFit(tx: Tx | undefined, input: EventFitInput): Promise<EventFit> {
  const now = input.now ?? new Date();
  const snapshot = await buildSnapshot(input.vendorId, input.serviceDayId, now, { tx, includeHeld: true });
  const commitments = input.excludeOrderId ? snapshot.lines.filter((l) => l.orderId !== input.excludeOrderId) : snapshot.lines;
  const base = plan({ ...snapshot, lines: commitments });

  const candidate: PlannerLine[] = input.lines.map((l, i) => ({
    orderItemId: `${CANDIDATE_ORDER_ID}-${i}`,
    orderId: CANDIDATE_ORDER_ID,
    orderRef: "This event",
    itemId: l.menuItemId,
    quantity: l.quantity,
    dueAt: input.dueAt.getTime(),
    createdAt: now.getTime(),
  }));
  const withEvent = plan({ ...snapshot, lines: [...commitments, ...candidate] });

  const problems: string[] = [];
  for (const r of withEvent.risks) {
    const mine = r.assignments.filter((a) => a.orderId === CANDIDATE_ORDER_ID).reduce((n, a) => n + a.quantity, 0);
    if (mine > 0) problems.push(r.reason);
  }
  const before = atRiskExcept(base, CANDIDATE_ORDER_ID);
  const after = atRiskExcept(withEvent, CANDIDATE_ORDER_ID);
  if (after > before) {
    const refs = [
      ...new Set(
        withEvent.risks.flatMap((r) => r.assignments.filter((a) => a.orderId !== CANDIDATE_ORDER_ID).map((a) => a.orderRef)),
      ),
    ];
    problems.push(
      `It would make ${after - before} portion${after - before === 1 ? "" : "s"} of orders the kitchen already accepted late (${refs.slice(0, 4).join(", ")}${refs.length > 4 ? ", …" : ""}).`,
    );
  }

  const batches: EventFitBatch[] = withEvent.batches
    .filter((b) => b.assignments.some((a) => a.orderId === CANDIDATE_ORDER_ID))
    .map((b) => ({
      itemName: b.itemName,
      stationName: b.stationName,
      quantity: b.assignments.filter((a) => a.orderId === CANDIDATE_ORDER_ID).reduce((n, a) => n + a.quantity, 0),
      startAt: new Date(b.startAt).toISOString(),
      endAt: new Date(b.endAt).toISOString(),
    }))
    .sort((a, b) => a.startAt.localeCompare(b.startAt));

  return { fits: problems.length === 0, problems, batches, alreadyAtRisk: before };
}

/** One line for a refusal: the first reason, plus how many more. */
export function fitSummary(fit: EventFit, dueAt: Date): string {
  if (fit.fits) return `Fits: the kitchen can have it ready for ${formatTimeWAT(dueAt)} WAT.`;
  const more = fit.problems.length - 1;
  return `The kitchen cannot have this ready for ${formatTimeWAT(dueAt)} WAT. ${fit.problems[0]}${more > 0 ? ` (${more} more problem${more === 1 ? "" : "s"}.)` : ""}`;
}
