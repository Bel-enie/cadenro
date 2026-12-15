import { describe, expect, it } from "vitest";
import { exampleAnchor, hasActionablePlan, kitchenExample } from "@/lib/kitchen-example";
import type { Plan } from "@/modules/planning/planner";

/** A visitor's clock on 15 Dec 2026 in West Africa Time (UTC+1). */
const at = (hhmm: string) => new Date(`2026-12-15T${hhmm}:00+01:00`).getTime();
const MIN = 60_000;

describe("homepage kitchen example", () => {
  const times = ["00:30", "06:59", "07:00", "09:00", "11:58", "12:00", "15:00", "18:59", "19:00", "21:00", "23:30"];

  it.each(times)("at %s WAT shows a plan that is on time and still ahead of the visitor", (hhmm) => {
    const now = at(hhmm);
    const ex = kitchenExample(now);
    expect(ex.plan.summary.feasible).toBe(true);
    expect(ex.plan.summary.atRiskPortions).toBe(0);
    expect(ex.plan.batches).toHaveLength(3);
    expect(ex.paidPlates).toBe(ex.plan.summary.paidPortions);
    expect(ex.paidPlates).toBe(28);
    // Nothing in the example has already happened from the visitor's point of view.
    expect(ex.anchor).toBeGreaterThanOrEqual(now);
    for (const b of ex.plan.batches) expect(b.startAt).toBeGreaterThanOrEqual(ex.anchor);
    expect(ex.nextPickup.at).toBeGreaterThan(now);
    expect(ex.nextPickup.portions).toBe(12);
    expect(hasActionablePlan(ex.plan)).toBe(true);
  });

  it("cooks the earliest pickups first, in full batches", () => {
    const ex = kitchenExample(at("12:00"));
    const rows = ex.plan.batches.map((b) => [b.itemName, b.quantity, (b.startAt - ex.anchor) / MIN]);
    expect(rows).toEqual([
      ["Jollof rice", 12, expect.any(Number)],
      ["Fried rice", 10, expect.any(Number)],
      ["Jollof rice", 6, expect.any(Number)],
    ]);
    // Every batch finishes before its pickup, less the packing buffer.
    for (const b of ex.plan.batches) expect(b.endAt).toBeLessThanOrEqual(ex.anchor + 75 * MIN - 5 * MIN);
  });

  it("labels the day: today during service and early morning, tomorrow after the last order time", () => {
    expect(exampleAnchor(at("00:30"))).toEqual({ anchor: at("11:00"), day: "today" });
    expect(exampleAnchor(at("06:59"))).toEqual({ anchor: at("11:00"), day: "today" });
    expect(exampleAnchor(at("07:00"))).toEqual({ anchor: at("07:00"), day: "today" });
    expect(exampleAnchor(at("12:02"))).toEqual({ anchor: at("12:05"), day: "today" });
    expect(exampleAnchor(at("18:59"))).toEqual({ anchor: at("19:00"), day: "today" });
    expect(exampleAnchor(at("19:00"))).toEqual({ anchor: new Date("2026-12-16T11:00:00+01:00").getTime(), day: "tomorrow" });
    expect(exampleAnchor(at("23:30")).day).toBe("tomorrow");
  });

  it("uses the real plan only when it has batches and nothing at risk", () => {
    const base = kitchenExample(at("12:00")).plan;
    const lateOnly: Plan = { ...base, batches: [], summary: { ...base.summary, atRiskPortions: 28, feasible: false } };
    const empty: Plan = { ...base, batches: [], summary: { ...base.summary, atRiskPortions: 0 } };
    const someLate: Plan = { ...base, summary: { ...base.summary, atRiskPortions: 2, feasible: false } };
    expect(hasActionablePlan(base)).toBe(true);
    expect(hasActionablePlan(lateOnly)).toBe(false);
    expect(hasActionablePlan(empty)).toBe(false);
    expect(hasActionablePlan(someLate)).toBe(false);
    expect(hasActionablePlan(null)).toBe(false);
  });
});
