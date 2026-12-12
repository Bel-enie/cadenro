/** Event statuses and their wording. A plain module: the browser views import it too. */

export type EventStatus =
  | "NEW"
  | "QUOTED"
  | "CHANGES_REQUESTED"
  | "QUOTE_EXPIRED"
  | "AWAITING_PAYMENT"
  | "CONFIRMED"
  | "COMPLETED"
  | "NEEDS_ATTENTION"
  | "DECLINED"
  | "CANCELLED";

export const CUSTOMER_LABEL: Record<EventStatus, string> = {
  NEW: "Waiting for a quotation",
  QUOTED: "Quotation ready",
  CHANGES_REQUESTED: "Changes requested",
  QUOTE_EXPIRED: "Quotation expired",
  AWAITING_PAYMENT: "Awaiting payment",
  CONFIRMED: "Booked and paid",
  COMPLETED: "Collected",
  NEEDS_ATTENTION: "Paid, needs attention",
  DECLINED: "Declined by the kitchen",
  CANCELLED: "Cancelled",
};

export const KITCHEN_LABEL: Record<EventStatus, string> = {
  NEW: "New enquiry",
  QUOTED: "Quotation sent",
  CHANGES_REQUESTED: "Changes requested",
  QUOTE_EXPIRED: "Quotation expired",
  AWAITING_PAYMENT: "Accepted, awaiting payment",
  CONFIRMED: "Confirmed",
  COMPLETED: "Collected",
  NEEDS_ATTENTION: "Paid, needs attention",
  DECLINED: "Declined",
  CANCELLED: "Cancelled by customer",
};

export const STATUS_TONE: Record<EventStatus, "neutral" | "info" | "success" | "warning" | "danger"> = {
  NEW: "info",
  QUOTED: "info",
  CHANGES_REQUESTED: "warning",
  QUOTE_EXPIRED: "neutral",
  AWAITING_PAYMENT: "warning",
  CONFIRMED: "success",
  COMPLETED: "success",
  NEEDS_ATTENTION: "danger",
  DECLINED: "neutral",
  CANCELLED: "neutral",
};
