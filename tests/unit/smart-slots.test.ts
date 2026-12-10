import { describe, expect, it } from "vitest";
import {
  isFillingUp,
  recommendedSlot,
  slotStanding,
  type SlotCounters,
} from "@/lib/smart-slots";

const slot = (
  id: string,
  hhmm: string,
  available: number,
  over: Partial<SlotCounters> = {},
): SlotCounters => ({
  id,
  startAt: `2026-12-11T${hhmm}:00+01:00`,
  totalUnits: 20,
  availableUnits: available,
  bookable: true,
  ...over,
});

describe("smart slots", () => {
  it("labels full, closed and too-small windows as not selectable states", () => {
    expect(slotStanding(slot("a", "12:00", 0), 1, null)).toBe("full");
    expect(
      slotStanding(slot("a", "12:00", 0, { bookable: false }), 1, null),
    ).toBe("full");
    expect(
      slotStanding(slot("a", "12:00", 8, { bookable: false }), 1, null),
    ).toBe("closed");
    expect(slotStanding(slot("a", "12:00", 3), 4, null)).toBe("short");
  });

  it("marks the last quarter of a window (at least the last two places) as filling up", () => {
    expect(isFillingUp({ totalUnits: 20, availableUnits: 5 })).toBe(true);
    expect(isFillingUp({ totalUnits: 20, availableUnits: 6 })).toBe(false);
    expect(isFillingUp({ totalUnits: 4, availableUnits: 2 })).toBe(true);
    expect(isFillingUp({ totalUnits: 4, availableUnits: 3 })).toBe(false);
    expect(isFillingUp({ totalUnits: 20, availableUnits: 0 })).toBe(false);
  });

  it("recommends the earliest window with room to spare, and only one", () => {
    const slots = [
      slot("late", "12:30", 18),
      slot("early-full", "11:30", 0),
      slot("early-filling", "11:45", 4),
      slot("noon", "12:00", 15),
    ];
    const rec = recommendedSlot(slots, 2);
    expect(rec).toBe("noon");
    const standings = slots.map((s) => slotStanding(s, 2, rec));
    expect(standings).toEqual(["available", "full", "filling", "recommended"]);
    expect(standings.filter((s) => s === "recommended")).toHaveLength(1);
  });

  it("takes the order size into account", () => {
    const slots = [slot("a", "12:00", 7), slot("b", "12:15", 15)];
    expect(recommendedSlot(slots, 1)).toBe("a");
    expect(recommendedSlot(slots, 8)).toBe("b");
    expect(recommendedSlot(slots, 16)).toBe(null);
  });
});
