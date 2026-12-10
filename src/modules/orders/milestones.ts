/**
 * Student-facing order progress: five plain milestones derived from the four independent order states.
 * Pure and unit-tested. A milestone is only "done" when the backend state says so: payment is confirmed only
 * once the server has verified it, and collection only once a pickup code was redeemed.
 */

export type MilestoneKey =
  "reserved" | "paid" | "preparing" | "ready" | "collected";
export type MilestoneState = "done" | "current" | "upcoming";

export interface Milestone {
  key: MilestoneKey;
  label: string;
  state: MilestoneState;
  at: string | null;
  note?: string;
}

export interface Interruption {
  tone: "warning" | "danger" | "neutral" | "info";
  title: string;
  body: string;
}

export interface MilestoneInput {
  paymentState: string;
  allocationState: string;
  fulfillmentState: string;
  refundState: string;
  createdAt: string;
  verifiedAt: string | null;
  preparingAt: string | null;
  readyAt: string | null;
  collectedAt: string | null;
  holdLive: boolean;
}

const LABELS: Record<MilestoneKey, string> = {
  reserved: "Order reserved",
  paid: "Payment confirmed",
  preparing: "Preparing your food",
  ready: "Ready to collect",
  collected: "Collected",
};

export function orderMilestones(o: MilestoneInput): {
  milestones: Milestone[];
  interruption: Interruption | null;
} {
  const paid = o.paymentState === "VERIFIED";
  const f = o.fulfillmentState;
  const done: Record<MilestoneKey, boolean> = {
    reserved: true,
    paid,
    preparing:
      paid &&
      (o.preparingAt !== null ||
        ["PREPARING", "READY", "COLLECTED"].includes(f)),
    ready: paid && (o.readyAt !== null || ["READY", "COLLECTED"].includes(f)),
    collected: paid && f === "COLLECTED",
  };
  const at: Record<MilestoneKey, string | null> = {
    reserved: o.createdAt,
    paid: o.verifiedAt,
    preparing: o.preparingAt,
    ready: o.readyAt,
    collected: o.collectedAt,
  };

  let interruption: Interruption | null = null;
  if (o.refundState === "FULL")
    interruption = {
      tone: "neutral",
      title: "Refunded",
      body: "A refund for this order was confirmed.",
    };
  else if (o.refundState !== "NONE")
    interruption = {
      tone: "info",
      title: "Refund in progress",
      body: "Support is processing a refund for this order.",
    };
  else if (f === "CANCELLED")
    interruption = {
      tone: "neutral",
      title: "Cancelled",
      body: paid
        ? "This order was cancelled."
        : "This order was cancelled before payment. You were not charged.",
    };
  else if (!paid && !o.holdLive)
    interruption = {
      tone: "neutral",
      title: "Reservation ended",
      body: "The 10-minute reservation ran out before a payment was confirmed. You were not charged.",
    };
  else if (paid && o.allocationState === "EXCEPTION")
    interruption = {
      tone: "warning",
      title: "Paid, needs a new pickup time",
      body: "Your payment is confirmed but the pickup time filled up. Support or the kitchen will offer another time or a refund.",
    };
  else if (f === "NO_SHOW")
    interruption = {
      tone: "warning",
      title: "Marked as not collected",
      body: "The pickup time passed without collection. Contact the kitchen or support if this is wrong.",
    };
  else if (f === "EXCEPTION")
    interruption = {
      tone: "warning",
      title: "The kitchen flagged a problem",
      body: "The kitchen could not complete this order as planned. Support will contact you.",
    };

  const keys: MilestoneKey[] = [
    "reserved",
    "paid",
    "preparing",
    "ready",
    "collected",
  ];
  const firstOpen = keys.find((k) => !done[k]);
  const milestones = keys.map<Milestone>((k) => {
    const state: MilestoneState = done[k]
      ? "done"
      : k === firstOpen && !interruption
        ? "current"
        : "upcoming";
    const m: Milestone = {
      key: k,
      label: LABELS[k],
      state,
      at: done[k] ? at[k] : null,
    };
    if (state === "current") {
      if (k === "paid")
        m.note = "Waiting for the payment to be confirmed with the provider.";
      if (k === "preparing")
        m.note = "The kitchen starts cooking ahead of your pickup time.";
      if (k === "ready") m.note = "Your food is being prepared.";
      if (k === "collected") m.note = "Show your pickup code at the counter.";
    }
    return m;
  });
  return { milestones, interruption };
}
