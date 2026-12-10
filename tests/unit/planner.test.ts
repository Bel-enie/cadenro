import { describe, expect, it } from "vitest";
import { plan, type PlannerSnapshot } from "@/modules/planning/planner";

/** Times are built from a fixed service date so the fixture reads like the TRD example (WAT = UTC+1). */
const t = (hhmm: string) => new Date(`2026-12-11T${hhmm}:00+01:00`).getTime();
const MIN = 60_000;

function fixture(overrides: Partial<PlannerSnapshot> = {}): PlannerSnapshot {
  return {
    now: t("11:30"),
    packingBufferMinutes: 5,
    items: [
      {
        itemId: "rice",
        name: "Jollof rice",
        prepMinutes: 15,
        batchCapacity: 12,
        stationId: null,
      },
    ],
    stations: [
      {
        id: "s1",
        name: "Stove 1",
        availability: [{ start: t("11:30"), end: t("14:00") }],
      },
    ],
    lines: [
      {
        orderItemId: "l1",
        orderId: "o1",
        orderRef: "CDN-0001",
        itemId: "rice",
        quantity: 10,
        dueAt: t("12:15"),
        createdAt: 1,
      },
      {
        orderItemId: "l2",
        orderId: "o2",
        orderRef: "CDN-0002",
        itemId: "rice",
        quantity: 8,
        dueAt: t("12:15"),
        createdAt: 2,
      },
      {
        orderItemId: "l3",
        orderId: "o3",
        orderRef: "CDN-0003",
        itemId: "rice",
        quantity: 6,
        dueAt: t("12:15"),
        createdAt: 3,
      },
    ],
    startedBatches: [],
    readyStock: [],
    ...overrides,
  };
}

describe("deterministic production planner", () => {
  it("T24: 24 portions due 12:15 → two non-overlapping 12-portion batches finishing by 12:10", () => {
    const p = plan(fixture());
    expect(p.summary.feasible).toBe(true);
    expect(p.batches).toHaveLength(2);
    const [b1, b2] = p.batches
      .map((b) => ({ start: b.startAt, end: b.endAt, qty: b.quantity }))
      .sort((a, b) => a.start - b.start);
    expect(b1).toEqual({ start: t("11:40"), end: t("11:55"), qty: 12 });
    expect(b2).toEqual({ start: t("11:55"), end: t("12:10"), qty: 12 });
    expect(p.summary.plannedPortions).toBe(24);
    expect(p.summary.atRiskPortions).toBe(0);
  });

  it("T25: at 11:50 only one batch fits; exactly 12 portions flagged with the exact shortfall, nothing starts in the past", () => {
    const p = plan(fixture({ now: t("11:50") }));
    expect(p.summary.feasible).toBe(false);
    expect(p.batches).toHaveLength(1);
    // The on-time batch starts now (11:50–12:05) rather than at 11:55, so no 5-minute gap is stranded.
    expect(p.batches[0]!.startAt).toBe(t("11:50"));
    expect(p.batches[0]!.endAt).toBe(t("12:05"));
    expect(p.risks).toHaveLength(1);
    expect(p.risks[0]!.quantity).toBe(12);
    expect(p.risks[0]!.deadline).toBe(t("12:10"));
    // Run back to back, the second batch finishes at 12:20: 10 minutes after the 12:10 cooking deadline.
    expect(p.risks[0]!.proposedStartAt).toBe(t("12:05"));
    expect(p.risks[0]!.earliestPossibleFinish).toBe(t("12:20"));
    expect(p.risks[0]!.shortfallMinutes).toBe(10);
    expect(p.risks[0]!.proposedStationId).toBe("s1");
    for (const b of p.batches)
      expect(b.startAt).toBeGreaterThanOrEqual(t("11:50"));
    // The promise is not moved: deadlines are still derived from the original 12:15 pickup.
    expect(p.batches[0]!.deadline).toBe(t("12:10"));
  });

  it("regression: reported earliest finish matches two consecutive 15-minute batches (12:20, not 12:25)", () => {
    // 24 portions, 12 per batch, 15 min per batch, one station, now 11:50, cooking deadline 12:10.
    const p = plan(
      fixture({
        now: t("11:50"),
        lines: [
          {
            orderItemId: "l1",
            orderId: "o1",
            orderRef: "CDN-0001",
            itemId: "rice",
            quantity: 24,
            dueAt: t("12:15"),
            createdAt: 1,
          },
        ],
      }),
    );
    expect(p.summary.plannedPortions).toBe(12);
    expect(p.summary.atRiskPortions).toBe(12);
    expect(p.batches.map((b) => [b.startAt, b.endAt])).toEqual([
      [t("11:50"), t("12:05")],
    ]);
    expect(p.risks[0]!.earliestPossibleFinish).toBe(t("12:20"));
    expect(p.risks[0]!.reason).toMatch(/in this plan/);
  });

  it("slides on-time batches as late as their deadlines allow, and lists them by start time", () => {
    const p = plan(
      fixture({
        items: [
          {
            itemId: "rice",
            name: "Jollof rice",
            prepMinutes: 15,
            batchCapacity: 12,
            stationId: null,
          },
          {
            itemId: "beans",
            name: "Ewa agoyin",
            prepMinutes: 20,
            batchCapacity: 10,
            stationId: null,
          },
        ],
        lines: [
          {
            orderItemId: "l1",
            orderId: "o1",
            orderRef: "CDN-0001",
            itemId: "beans",
            quantity: 8,
            dueAt: t("13:00"),
            createdAt: 1,
          },
          {
            orderItemId: "l2",
            orderId: "o2",
            orderRef: "CDN-0002",
            itemId: "rice",
            quantity: 12,
            dueAt: t("12:15"),
            createdAt: 2,
          },
        ],
      }),
    );
    expect(p.summary.feasible).toBe(true);
    // Rice must finish by 12:10 and beans by 12:55; each is cooked as late as allowed, not at 11:30.
    expect(p.batches.map((b) => [b.itemId, b.startAt, b.endAt])).toEqual([
      ["rice", t("11:55"), t("12:10")],
      ["beans", t("12:35"), t("12:55")],
    ]);
    expect(p.batches.map((b) => b.id)).toEqual(["batch-1", "batch-2"]);
  });

  it("reserved late slots never overlap planned or started work", () => {
    const p = plan(
      fixture({
        now: t("11:50"),
        readyStock: [],
        lines: [
          ...fixture().lines,
          {
            orderItemId: "l4",
            orderId: "o4",
            orderRef: "CDN-0004",
            itemId: "rice",
            quantity: 12,
            dueAt: t("12:15"),
            createdAt: 4,
          },
        ],
      }),
    );
    const busy = [
      ...p.batches.map((b) => [b.startAt, b.endAt] as const),
      ...p.risks
        .filter((r) => r.proposedStartAt !== null)
        .map((r) => [r.proposedStartAt!, r.earliestPossibleFinish!] as const),
    ].sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < busy.length; i++)
      expect(busy[i]![0]).toBeGreaterThanOrEqual(busy[i - 1]![1]);
    expect(p.summary.atRiskPortions).toBe(24);
    expect(p.risks.map((r) => r.earliestPossibleFinish)).toEqual([
      t("12:20"),
      t("12:35"),
    ]);
  });

  it("is deterministic: same snapshot → identical plan and hash", () => {
    const a = plan(fixture());
    const b = plan(fixture());
    expect(a).toEqual(b);
    expect(a.inputHash).toHaveLength(16);
    expect(plan(fixture({ now: t("11:31") })).inputHash).not.toBe(a.inputHash);
  });

  it("preserves started batches and does not re-plan their portions", () => {
    const started = {
      id: "started-1",
      stationId: "s1",
      itemId: "rice",
      start: t("11:35"),
      end: t("11:50"),
      assignments: [
        {
          orderItemId: "l1",
          orderId: "o1",
          orderRef: "CDN-0001",
          quantity: 10,
        },
      ],
    };
    const p = plan(fixture({ now: t("11:40"), startedBatches: [started] }));
    expect(p.batches.find((b) => b.id === "started-1")?.status).toBe("STARTED");
    expect(p.summary.alreadyInProgress).toBe(10);
    // 14 portions remain. The stove is busy until 11:50 and the deadline is 12:10, so only one more
    // 15-minute batch fits (11:50–12:05): 12 planned, 2 honestly flagged, nothing overlaps started work.
    const planned = p.batches.filter((b) => b.status === "PLANNED");
    expect(planned).toHaveLength(1);
    expect(planned[0]!.quantity).toBe(12);
    expect(planned[0]!.startAt).toBe(t("11:50"));
    expect(p.risks[0]!.earliestPossibleFinish).toBe(t("12:20"));
    expect(p.summary.atRiskPortions).toBe(2);
    expect(p.summary.feasible).toBe(false);
    // With the stove free from 11:30 instead, both remaining batches fit.
    const earlier = plan(
      fixture({
        now: t("11:40"),
        startedBatches: [{ ...started, start: t("11:20"), end: t("11:35") }],
      }),
    );
    expect(earlier.summary.feasible).toBe(true);
    expect(
      earlier.batches
        .filter((b) => b.status === "PLANNED")
        .reduce((n, b) => n + b.quantity, 0),
    ).toBe(14);
  });

  it("accepts started work that overlaps on one station and plans around all of it", () => {
    // Production case (11 December): two orders marked preparing on the same stove five minutes apart became two
    // overlapping started batches, and the overlap check treated the kitchen's real state as a planner bug.
    const startedA = {
      id: "prep-a",
      stationId: "s1",
      itemId: "rice",
      start: t("11:35"),
      end: t("11:50"),
      assignments: [
        {
          orderItemId: "l1",
          orderId: "o1",
          orderRef: "CDN-0001",
          quantity: 10,
        },
      ],
    };
    const startedB = {
      ...startedA,
      id: "prep-b",
      start: t("11:40"),
      end: t("11:55"),
      assignments: [
        { orderItemId: "l2", orderId: "o2", orderRef: "CDN-0002", quantity: 8 },
      ],
    };
    const p = plan(
      fixture({ now: t("11:45"), startedBatches: [startedA, startedB] }),
    );
    expect(p.summary.alreadyInProgress).toBe(18);
    const planned = p.batches.filter((b) => b.status === "PLANNED");
    expect(planned.reduce((n, b) => n + b.quantity, 0)).toBe(6);
    // The new batch waits for both started batches to finish.
    expect(planned[0]!.startAt).toBeGreaterThanOrEqual(t("11:55"));
    expect(planned[0]!.endAt).toBeLessThanOrEqual(t("12:10"));
  });

  it("uses confirmed ready stock before planning new batches", () => {
    const p = plan(fixture({ readyStock: [{ itemId: "rice", quantity: 20 }] }));
    expect(p.summary.coveredByReadyStock).toBe(20);
    expect(p.batches).toHaveLength(1);
    expect(p.batches[0]!.quantity).toBe(4);
  });

  it("adds a second station as more lane time, never as an invented pickup promise", () => {
    const p = plan(
      fixture({
        now: t("11:50"),
        stations: [
          {
            id: "s1",
            name: "Stove 1",
            availability: [{ start: t("11:30"), end: t("14:00") }],
          },
          {
            id: "s2",
            name: "Stove 2",
            availability: [{ start: t("11:30"), end: t("14:00") }],
          },
        ],
      }),
    );
    expect(p.summary.feasible).toBe(true);
    expect(new Set(p.batches.map((b) => b.stationId)).size).toBe(2);
    for (const b of p.batches) expect(b.endAt).toBeLessThanOrEqual(t("12:10"));
  });

  it("flags items without preparation rules instead of guessing", () => {
    const p = plan(fixture({ items: [] }));
    expect(p.batches).toHaveLength(0);
    expect(p.risks[0]!.reason).toMatch(/no preparation rules/i);
    expect(p.risks[0]!.quantity).toBe(24);
  });

  it("never over-assigns a line across batches", () => {
    const p = plan(
      fixture({
        items: [
          {
            itemId: "rice",
            name: "Jollof rice",
            prepMinutes: 5,
            batchCapacity: 5,
            stationId: null,
          },
        ],
      }),
    );
    const perLine = new Map<string, number>();
    for (const b of p.batches)
      for (const a of b.assignments)
        perLine.set(
          a.orderItemId,
          (perLine.get(a.orderItemId) ?? 0) + a.quantity,
        );
    expect(perLine.get("l1")).toBe(10);
    expect(perLine.get("l2")).toBe(8);
    expect(perLine.get("l3")).toBe(6);
    expect(p.batches.every((b) => b.quantity <= 5)).toBe(true);
    expect(p.batches.length * 5 * MIN).toBeGreaterThanOrEqual(24 * MIN);
  });
});
