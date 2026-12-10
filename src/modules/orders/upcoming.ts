/**
 * Which active order the student should see first. Pure (no I/O, clock passed in) so it is unit-tested.
 *
 * Order of priority:
 *   0. ready to collect (including a ready order whose window has ended: the food is waiting);
 *   1. upcoming: paid and allocated with the window still open, or an unpaid hold that can still be paid,
 *      earliest pickup window first;
 *   2. overdue: paid, window ended, kitchen has not marked it ready;
 *   3. needs attention: allocation or fulfilment exception.
 * Collected, cancelled and no-show orders are never "upcoming".
 */

export type PickupStanding =
  "ready" | "upcoming" | "awaiting_payment" | "overdue" | "attention";

export interface RankableOrder {
  id: string;
  paymentState: string;
  allocationState: string;
  fulfillmentState: string;
  promisedStart: string;
  promisedEnd: string;
  createdAt: string;
  canCheckout: boolean;
}

const TIER: Record<PickupStanding, number> = {
  ready: 0,
  upcoming: 1,
  awaiting_payment: 1,
  overdue: 2,
  attention: 3,
};

export function pickupStanding(
  o: RankableOrder,
  now: number,
): PickupStanding | null {
  if (["COLLECTED", "CANCELLED", "NO_SHOW"].includes(o.fulfillmentState))
    return null;
  if (o.allocationState === "EXCEPTION" || o.fulfillmentState === "EXCEPTION")
    return "attention";
  if (o.fulfillmentState === "READY") return "ready";
  if (o.paymentState === "VERIFIED" && o.allocationState === "ALLOCATED")
    return Date.parse(o.promisedEnd) >= now ? "upcoming" : "overdue";
  if (o.canCheckout) return "awaiting_payment";
  return null;
}

export function sortActiveOrders<T extends RankableOrder>(
  orders: T[],
  now: number,
): Array<T & { standing: PickupStanding }> {
  return orders
    .map((o) => ({ ...o, standing: pickupStanding(o, now) }))
    .filter((o): o is T & { standing: PickupStanding } => o.standing !== null)
    .sort(
      (a, b) =>
        TIER[a.standing] - TIER[b.standing] ||
        Date.parse(a.promisedStart) - Date.parse(b.promisedStart) ||
        Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
        (a.id < b.id ? -1 : 1),
    );
}
