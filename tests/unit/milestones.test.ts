import { describe, expect, it } from "vitest";
import {
  orderMilestones,
  type MilestoneInput,
} from "@/modules/orders/milestones";

const base: MilestoneInput = {
  paymentState: "PENDING",
  allocationState: "HELD",
  fulfillmentState: "NOT_STARTED",
  refundState: "NONE",
  createdAt: "2026-12-11T10:00:00Z",
  verifiedAt: null,
  preparingAt: null,
  readyAt: null,
  collectedAt: null,
  holdLive: true,
};
const states = (i: MilestoneInput) =>
  orderMilestones(i).milestones.map((m) => `${m.key}:${m.state}`);

describe("student order milestones", () => {
  it("a fresh hold is reserved, with payment confirmation current and pending", () => {
    expect(states(base)).toEqual([
      "reserved:done",
      "paid:current",
      "preparing:upcoming",
      "ready:upcoming",
      "collected:upcoming",
    ]);
    expect(orderMilestones(base).milestones[1]!.note).toMatch(/waiting/i);
  });

  it("never shows payment confirmed before the server verified it", () => {
    // A provider redirect or pending attempt leaves payment unconfirmed even if the kitchen state looked advanced.
    const r = orderMilestones({
      ...base,
      paymentState: "PENDING",
      fulfillmentState: "READY",
      readyAt: "2026-12-11T11:00:00Z",
    });
    expect(r.milestones.find((m) => m.key === "paid")!.state).not.toBe("done");
    expect(r.milestones.find((m) => m.key === "ready")!.state).not.toBe("done");
  });

  it("walks through preparing, ready and collected from backend states", () => {
    const paid = {
      ...base,
      paymentState: "VERIFIED",
      allocationState: "ALLOCATED",
      verifiedAt: "2026-12-11T10:02:00Z",
    };
    expect(states(paid)).toEqual([
      "reserved:done",
      "paid:done",
      "preparing:current",
      "ready:upcoming",
      "collected:upcoming",
    ]);
    expect(
      states({
        ...paid,
        fulfillmentState: "PREPARING",
        preparingAt: "2026-12-11T11:40:00Z",
      })[3],
    ).toBe("ready:current");
    expect(
      states({
        ...paid,
        fulfillmentState: "READY",
        preparingAt: "x",
        readyAt: "y",
      })[4],
    ).toBe("collected:current");
    expect(
      states({
        ...paid,
        fulfillmentState: "COLLECTED",
        preparingAt: "x",
        readyAt: "y",
        collectedAt: "z",
      }).every((s) => s.endsWith(":done")),
    ).toBe(true);
  });

  it("names interruptions instead of pretending progress", () => {
    expect(
      orderMilestones({ ...base, holdLive: false }).interruption?.title,
    ).toBe("Reservation ended");
    expect(
      orderMilestones({
        ...base,
        fulfillmentState: "CANCELLED",
        holdLive: false,
      }).interruption?.body,
    ).toMatch(/not charged/);
    const exception = orderMilestones({
      ...base,
      paymentState: "VERIFIED",
      allocationState: "EXCEPTION",
      verifiedAt: "t",
    });
    expect(exception.interruption?.title).toMatch(/needs a new pickup time/);
    expect(exception.milestones.some((m) => m.state === "current")).toBe(false);
    expect(
      orderMilestones({
        ...base,
        paymentState: "VERIFIED",
        allocationState: "ALLOCATED",
        refundState: "FULL",
        verifiedAt: "t",
      }).interruption?.title,
    ).toBe("Refunded");
  });
});
