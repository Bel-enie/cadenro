import { describe, expect, it } from "vitest";
import {
  pickupStanding,
  sortActiveOrders,
  type RankableOrder,
} from "@/modules/orders/upcoming";

const at = (hhmm: string) => `2026-12-11T${hhmm}:00+01:00`;
const NOW = Date.parse(at("12:05"));

function order(
  id: string,
  start: string,
  end: string,
  over: Partial<RankableOrder> = {},
): RankableOrder {
  return {
    id,
    paymentState: "VERIFIED",
    allocationState: "ALLOCATED",
    fulfillmentState: "NOT_STARTED",
    promisedStart: at(start),
    promisedEnd: at(end),
    createdAt: at("09:00"),
    canCheckout: false,
    ...over,
  };
}

describe("upcoming pickup ordering", () => {
  it("regression: the 12:15 pickup comes before a 13:00 pickup created later on the same day", () => {
    const later = order("later", "13:00", "13:15", { createdAt: at("10:30") });
    const earlier = order("earlier", "12:15", "12:30", {
      createdAt: at("10:00"),
    });
    // The list arrives newest-created first, as the database query used to return it.
    expect(sortActiveOrders([later, earlier], NOW).map((o) => o.id)).toEqual([
      "earlier",
      "later",
    ]);
  });

  it("puts a ready order first, even when its window has ended", () => {
    const ready = order("ready", "11:30", "11:45", {
      fulfillmentState: "READY",
    });
    const soon = order("soon", "12:15", "12:30");
    const sorted = sortActiveOrders([soon, ready], NOW);
    expect(sorted.map((o) => [o.id, o.standing])).toEqual([
      ["ready", "ready"],
      ["soon", "upcoming"],
    ]);
  });

  it("ranks a payable hold by its window alongside paid pickups", () => {
    const hold = order("hold", "12:30", "12:45", {
      paymentState: "PENDING",
      allocationState: "HELD",
      canCheckout: true,
    });
    const paid = order("paid", "13:00", "13:15");
    expect(
      sortActiveOrders([paid, hold], NOW).map((o) => [o.id, o.standing]),
    ).toEqual([
      ["hold", "awaiting_payment"],
      ["paid", "upcoming"],
    ]);
  });

  it("marks a paid order whose window ended without being ready as overdue, after current pickups", () => {
    const overdue = order("overdue", "11:00", "11:15", {
      fulfillmentState: "PREPARING",
    });
    const next = order("next", "12:15", "12:30");
    const sorted = sortActiveOrders([overdue, next], NOW);
    expect(sorted.map((o) => [o.id, o.standing])).toEqual([
      ["next", "upcoming"],
      ["overdue", "overdue"],
    ]);
  });

  it("never treats collected, cancelled, no-show or expired-unpaid orders as upcoming", () => {
    expect(
      pickupStanding(
        order("c", "12:15", "12:30", { fulfillmentState: "COLLECTED" }),
        NOW,
      ),
    ).toBeNull();
    expect(
      pickupStanding(
        order("x", "12:15", "12:30", { fulfillmentState: "CANCELLED" }),
        NOW,
      ),
    ).toBeNull();
    expect(
      pickupStanding(
        order("n", "12:15", "12:30", { fulfillmentState: "NO_SHOW" }),
        NOW,
      ),
    ).toBeNull();
    expect(
      pickupStanding(
        order("e", "12:15", "12:30", {
          paymentState: "PENDING",
          allocationState: "RELEASED",
          canCheckout: false,
        }),
        NOW,
      ),
    ).toBeNull();
  });

  it("keeps allocation exceptions visible, after the actionable pickups", () => {
    const exc = order("exc", "12:00", "12:15", {
      allocationState: "EXCEPTION",
    });
    const next = order("next", "12:15", "12:30");
    expect(sortActiveOrders([exc, next], NOW).map((o) => o.standing)).toEqual([
      "upcoming",
      "attention",
    ]);
  });
});
