/**
 * The homepage's kitchen preview, when the sample kitchen has nothing useful to show (in the evening its paid
 * plates are past their pickup times). A labelled, made-up service run through the real planner, with
 * pickup times placed relative to the visitor's clock so it reads sensibly at any hour. It never touches orders
 * or money, and the kitchen dashboard always shows real data.
 */
import { localDateWAT, watToUtc } from "@/lib/time";
import { plan, type Plan, type PlannerLine, type PlannerSnapshot } from "@/modules/planning/planner";

const MIN = 60_000;
/** The example kitchen serves from 07:00; from 19:00 the example shows tomorrow's lunch instead. */
const OPEN_MIN = 7 * 60;
const LAST_ORDER_MIN = 19 * 60;
/** Outside service hours the example runs as if it were 11:00 WAT. */
const LUNCH_ANCHOR = "11:00";

const DISHES = [
  { itemId: "jollof", name: "Jollof rice", prepMinutes: 15, batchCapacity: 12, priceKobo: 180_000 },
  { itemId: "fried-rice", name: "Fried rice", prepMinutes: 15, batchCapacity: 10, priceKobo: 200_000 },
] as const;

/** Paid orders in the example: dish, portions, minutes after the anchor that the pickup starts. */
const ORDERS: Array<[itemId: string, portions: number, dueAfterMinutes: number]> = [
  ["jollof", 4, 45],
  ["jollof", 3, 45],
  ["jollof", 5, 45],
  ["fried-rice", 6, 60],
  ["fried-rice", 4, 60],
  ["jollof", 6, 75],
];
const UNPAID_HOLDS = 6;

export interface KitchenExample {
  /** "today" when the example runs from now (or later this morning), "tomorrow" after the last order time. */
  day: "today" | "tomorrow";
  /** The instant the example plan is made at. */
  anchor: number;
  paidPlates: number;
  unpaidHolds: number;
  receivedKobo: number;
  nextPickup: { portions: number; at: number };
  plan: Plan;
}

/** Minutes since midnight in West Africa Time. */
function watMinutes(now: number): number {
  const [h, m] = new Date(now).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Africa/Lagos" }).split(":");
  return Number(h) * 60 + Number(m);
}

/** When the example's plan is made: now during service hours, else the next lunch at 11:00 WAT. */
export function exampleAnchor(now: number): { anchor: number; day: "today" | "tomorrow" } {
  const minutes = watMinutes(now);
  if (minutes >= OPEN_MIN && minutes < LAST_ORDER_MIN) return { anchor: Math.ceil(now / (5 * MIN)) * 5 * MIN, day: "today" };
  if (minutes < OPEN_MIN) return { anchor: watToUtc(localDateWAT(new Date(now)), LUNCH_ANCHOR).getTime(), day: "today" };
  const tomorrow = localDateWAT(new Date(now + 24 * 60 * MIN));
  return { anchor: watToUtc(tomorrow, LUNCH_ANCHOR).getTime(), day: "tomorrow" };
}

export function kitchenExample(now: number): KitchenExample {
  const { anchor, day } = exampleAnchor(now);
  const lines: PlannerLine[] = ORDERS.map(([itemId, quantity, after], i) => ({
    orderItemId: `example-${i + 1}`,
    orderId: `example-${i + 1}`,
    orderRef: `Example order ${i + 1}`,
    itemId,
    quantity,
    dueAt: anchor + after * MIN,
    createdAt: i,
  }));
  const snapshot: PlannerSnapshot = {
    now: anchor,
    packingBufferMinutes: 5,
    items: DISHES.map(({ itemId, name, prepMinutes, batchCapacity }) => ({ itemId, name, prepMinutes, batchCapacity, stationId: null })),
    stations: ["Stove 1", "Stove 2"].map((name, i) => ({ id: `stove-${i + 1}`, name, availability: [{ start: anchor, end: anchor + 4 * 60 * MIN }] })),
    lines,
    startedBatches: [],
    readyStock: [],
  };
  const price = new Map<string, number>(DISHES.map((d) => [d.itemId, d.priceKobo]));
  const firstDue = Math.min(...lines.map((l) => l.dueAt));
  return {
    day,
    anchor,
    paidPlates: lines.reduce((s, l) => s + l.quantity, 0),
    unpaidHolds: UNPAID_HOLDS,
    receivedKobo: lines.reduce((s, l) => s + l.quantity * (price.get(l.itemId) ?? 0), 0),
    nextPickup: { portions: lines.filter((l) => l.dueAt === firstDue).reduce((s, l) => s + l.quantity, 0), at: firstDue },
    plan: plan(snapshot),
  };
}

/** True when a real plan has something to show: batches to cook and nothing at risk. */
export function hasActionablePlan(p: Plan | null | undefined): p is Plan {
  return !!p && p.batches.length > 0 && p.summary.atRiskPortions === 0;
}
