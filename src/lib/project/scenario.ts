/**
 * The hypothetical "meals and catering" scenario from PROJECT_MANIFEST.json, run through the real planner.
 * The /project page draws the result, and tests/unit/project-routes.test.ts checks that it still says what the
 * manifest says it does. Illustrative inputs only: no kitchen, order or payment here is real.
 */
import { plan, type Plan, type PlannerLine, type PlannerSnapshot } from "@/modules/planning/planner";

const DAY = "2026-12-18"; // a Friday
export const at = (hhmm: string) => new Date(`${DAY}T${hhmm}:00+01:00`).getTime();

export const EVENT_ORDER_ID = "event";
export const SCENARIO = {
  dish: "Jollof rice",
  prepMinutes: 15,
  batchCapacity: 12,
  packingBufferMinutes: 5,
  stations: ["Station 1", "Station 2"],
  lunch: [
    { due: "12:00", orders: [3, 4, 2, 3] },
    { due: "12:30", orders: [4, 4, 4] },
    { due: "13:00", orders: [2, 3, 3, 4] },
  ],
  event: { due: "13:00", portions: 30 },
  now: "10:30",
} as const;

function snapshot(withEvent: boolean): PlannerSnapshot {
  const lines: PlannerLine[] = [];
  let n = 0;
  for (const window of SCENARIO.lunch) {
    for (const quantity of window.orders) {
      n++;
      lines.push({
        orderItemId: `meal-${n}`,
        orderId: `meal-${n}`,
        orderRef: `Lunch order ${n}`,
        itemId: "jollof",
        quantity,
        dueAt: at(window.due),
        createdAt: n,
      });
    }
  }
  if (withEvent) {
    lines.push({
      orderItemId: "event-1",
      orderId: EVENT_ORDER_ID,
      orderRef: "Event",
      itemId: "jollof",
      quantity: SCENARIO.event.portions,
      dueAt: at(SCENARIO.event.due),
      createdAt: 100,
    });
  }
  return {
    now: at(SCENARIO.now),
    packingBufferMinutes: SCENARIO.packingBufferMinutes,
    items: [
      { itemId: "jollof", name: SCENARIO.dish, prepMinutes: SCENARIO.prepMinutes, batchCapacity: SCENARIO.batchCapacity, stationId: null },
    ],
    stations: SCENARIO.stations.map((name, i) => ({ id: `s${i + 1}`, name, availability: [{ start: at("10:30"), end: at("14:00") }] })),
    lines,
    startedBatches: [],
    readyStock: [],
  };
}

export interface ScenarioResult {
  withoutEvent: Plan;
  withEvent: Plan;
  /** The same rule the kitchen's quotation check applies (src/modules/events/capacity.ts). */
  fits: boolean;
  mealPortions: number;
}

export function runScenario(): ScenarioResult {
  const withoutEvent = plan(snapshot(false));
  const withEvent = plan(snapshot(true));
  const eventLate = withEvent.risks.some((r) => r.assignments.some((a) => a.orderId === EVENT_ORDER_ID));
  const otherAtRisk = (p: Plan) =>
    p.risks.flatMap((r) => r.assignments).filter((a) => a.orderId !== EVENT_ORDER_ID).reduce((s, a) => s + a.quantity, 0);
  return {
    withoutEvent,
    withEvent,
    fits: !eventLate && otherAtRisk(withEvent) <= otherAtRisk(withoutEvent),
    mealPortions: SCENARIO.lunch.reduce((s, w) => s + w.orders.reduce((a, b) => a + b, 0), 0),
  };
}
