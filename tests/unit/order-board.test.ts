import { describe, expect, it } from "vitest";
import {
  averagePrepMinutes,
  matchesTab,
  paginate,
  parseBoardTab,
  searchOrders,
  sinceLabel,
  tabCounts,
} from "@/modules/orders/board";

const base = {
  paymentState: "VERIFIED",
  allocationState: "ALLOCATED",
  fulfillmentState: "NOT_STARTED",
  refundState: "NONE",
  holdLive: false,
};

describe("orders overview board", () => {
  it("keeps unpaid holds out of the paid tabs", () => {
    const hold = { ...base, paymentState: "PENDING", holdLive: true };
    expect(matchesTab(hold, "all")).toBe(false);
    expect(matchesTab(hold, "to_start")).toBe(false);
    expect(matchesTab(hold, "holds")).toBe(true);
    const expired = { ...hold, holdLive: false };
    expect(matchesTab(expired, "holds")).toBe(false);
  });

  it("counts each stage and the problems tab from the same orders", () => {
    const orders = [
      base,
      { ...base, fulfillmentState: "PREPARING" },
      { ...base, fulfillmentState: "READY" },
      { ...base, fulfillmentState: "COLLECTED" },
      { ...base, allocationState: "EXCEPTION" },
      { ...base, paymentState: "PENDING", holdLive: true },
    ];
    expect(tabCounts(orders)).toEqual({
      all: 5,
      to_start: 1,
      preparing: 1,
      ready: 1,
      collected: 1,
      holds: 1,
      problems: 1,
    });
  });

  it("does not offer kitchen stages for a paid order without capacity", () => {
    const paidNoSlot = { ...base, allocationState: "EXCEPTION" };
    expect(matchesTab(paidNoSlot, "to_start")).toBe(false);
    expect(matchesTab(paidNoSlot, "problems")).toBe(true);
  });

  it("maps the old queue filter and rejects unknown tabs", () => {
    expect(parseBoardTab("paid_open")).toBe("all");
    expect(parseBoardTab("ready")).toBe("ready");
    expect(parseBoardTab("drop table")).toBe("all");
    expect(parseBoardTab(undefined)).toBe("all");
  });

  it("searches references, first names and items without case", () => {
    const orders = [
      {
        publicReference: "CDN-AB12-CD34",
        customerLabel: "Tolu",
        items: [{ name: "Jollof rice" }],
      },
      {
        publicReference: "CDN-ZZ99-YY88",
        customerLabel: "Ada",
        items: [{ name: "Zobo" }],
      },
    ] as Parameters<typeof searchOrders>[0];
    expect(searchOrders(orders, "ab12")).toHaveLength(1);
    expect(searchOrders(orders, "ADA")).toHaveLength(1);
    expect(searchOrders(orders, "jollof")).toHaveLength(1);
    expect(searchOrders(orders, "  ")).toHaveLength(2);
    expect(searchOrders(orders, "suya")).toHaveLength(0);
  });

  it("averages only measured prep times", () => {
    expect(averagePrepMinutes([{ preparingAt: null, readyAt: null }])).toBe(
      null,
    );
    const avg = averagePrepMinutes([
      { preparingAt: "2026-12-11T11:00:00Z", readyAt: "2026-12-11T11:12:00Z" },
      { preparingAt: "2026-12-11T11:00:00Z", readyAt: "2026-12-11T11:15:00Z" },
      { preparingAt: "2026-12-11T11:00:00Z", readyAt: null },
    ]);
    expect(avg).toEqual({ minutes: 13.5, measured: 2 });
  });

  it("clamps pages", () => {
    const list = Array.from({ length: 17 }, (_, i) => i);
    expect(paginate(list, 1, 8).items).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(paginate(list, 3, 8)).toEqual({ items: [16], page: 3, pages: 3 });
    expect(paginate(list, 99, 8).page).toBe(3);
    expect(paginate(list, Number.NaN, 8).page).toBe(1);
    expect(paginate([], 2, 8)).toEqual({ items: [], page: 1, pages: 1 });
  });

  it("labels elapsed time", () => {
    const now = Date.parse("2026-12-11T12:00:00Z");
    expect(sinceLabel("2026-12-11T11:59:40Z", now)).toBe("just now");
    expect(sinceLabel("2026-12-11T11:56:00Z", now)).toBe("4 min ago");
    expect(sinceLabel("2026-12-11T09:30:00Z", now)).toBe("2 h ago");
  });
});
