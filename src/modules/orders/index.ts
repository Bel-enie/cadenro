import { one, q, withTx } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { localDateWAT } from "@/lib/time";
import { getPaymentProvider } from "@/modules/payments";
import { cancelUnpaidHold } from "@/modules/reservations";
import {
  audit,
  enqueueOutbox,
  lockOrder,
  openSupportCase,
  recordStatusEvent,
  type OrderRow,
} from "./common";

/** Read models for students and vendor staff, plus the cancellation request flow. */

export interface OrderLineDto {
  id: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPriceKobo: string;
  lineTotalKobo: string;
}

export interface TimelineEventDto {
  domain: string;
  from: string | null;
  to: string;
  actorType: string;
  reason: string | null;
  at: string;
}

export interface PaymentAttemptDto {
  id: string;
  merchantReference: string;
  status: string;
  mode: string;
  expectedAmountKobo: string;
  verifiedAmountKobo: string | null;
  verifiedAt: string | null;
  checkoutUrl: string | null;
  createdAt: string;
}

export type Tone = "neutral" | "info" | "success" | "warning" | "danger";

export interface OrderDto {
  id: string;
  publicReference: string;
  /** EVENT: a catering booking accepted from a quotation (see modules/events); its event lives at eventRequestId. */
  kind: "MEAL" | "EVENT";
  eventRequestId: string | null;
  vendor: {
    id: string;
    name: string;
    slug: string;
    locationText: string;
    pickupInstructions: string;
  };
  customerLabel: string;
  items: OrderLineDto[];
  subtotalKobo: string;
  feeKobo: string;
  totalKobo: string;
  currency: string;
  paymentState: string;
  allocationState: string;
  fulfillmentState: string;
  refundState: string;
  display: { label: string; tone: Tone; description: string };
  promisedStart: string;
  promisedEnd: string;
  serviceDate: string;
  holdExpiresAt: string | null;
  holdLive: boolean;
  verifiedAt: string | null;
  preparingAt: string | null;
  readyAt: string | null;
  collectedAt: string | null;
  createdAt: string;
  version: number;
  dataMode: string;
  payments: PaymentAttemptDto[];
  timeline: TimelineEventDto[];
  openCases: Array<{
    id: string;
    type: string;
    state: string;
    summary: string;
  }>;
  canCheckout: boolean;
  canCancelUnpaid: boolean;
  canRequestCancellation: boolean;
  hasPickupCode: boolean;
}

export function deriveDisplay(
  o: Pick<
    OrderRow,
    "payment_state" | "allocation_state" | "fulfillment_state" | "refund_state"
  >,
  holdLive: boolean,
): OrderDto["display"] {
  if (o.refund_state === "FULL")
    return {
      label: "Refunded",
      tone: "neutral",
      description: "A refund was confirmed for this order.",
    };
  if (o.fulfillment_state === "CANCELLED")
    return {
      label: "Cancelled",
      tone: "neutral",
      description: "This order was cancelled before payment.",
    };
  if (o.payment_state !== "VERIFIED") {
    if (o.allocation_state === "HELD" && holdLive) {
      return o.payment_state === "PENDING"
        ? {
            label: "Checking payment",
            tone: "info",
            description:
              "Your portions are reserved. We confirm the payment directly with the provider; no screenshot or redirect counts.",
          }
        : {
            label: "Reserved, awaiting payment",
            tone: "info",
            description:
              "Your portions and pickup window are held until the timer runs out.",
          };
    }
    return o.payment_state === "PENDING"
      ? {
          label: "Reservation expired, payment pending",
          tone: "warning",
          description:
            "The hold expired before the payment was confirmed. If the payment goes through we will try to re-reserve your window or open a support case.",
        }
      : {
          label: "Reservation expired",
          tone: "neutral",
          description: "The hold expired without payment. Nothing was charged.",
        };
  }
  if (o.allocation_state === "EXCEPTION")
    return {
      label: "Paid, needs resolution",
      tone: "warning",
      description:
        "Your payment is confirmed but the pickup window filled first. The vendor or support will offer an alternative or a refund.",
    };
  switch (o.fulfillment_state) {
    case "NOT_STARTED":
      return {
        label: "Paid, awaiting preparation",
        tone: "success",
        description:
          "Payment confirmed. The kitchen will start in time for your pickup window.",
      };
    case "PREPARING":
      return {
        label: "Being prepared",
        tone: "info",
        description: "The kitchen has started your order.",
      };
    case "READY":
      return {
        label: "Ready for pickup",
        tone: "success",
        description: "Show your pickup code at the counter.",
      };
    case "COLLECTED":
      return {
        label: "Collected",
        tone: "success",
        description: "Handed over and verified.",
      };
    case "NO_SHOW":
      return {
        label: "Not collected",
        tone: "warning",
        description:
          "The order was ready but not collected within the grace period. Contact the vendor or support.",
      };
    case "EXCEPTION":
      return {
        label: "Problem with order",
        tone: "danger",
        description:
          "The vendor could not fulfil this order. Support is handling an alternative or refund.",
      };
    default:
      return { label: o.fulfillment_state, tone: "neutral", description: "" };
  }
}

async function hydrate(
  order: OrderRow,
  viewer: "student" | "vendor",
): Promise<OrderDto> {
  const [vendor, items, events, attempts, cases, hold, student] =
    await Promise.all([
      one<{
        name: string;
        slug: string;
        location_text: string;
        pickup_instructions: string;
      }>(
        "select name, slug, location_text, pickup_instructions from vendors where id = $1",
        [order.vendor_id],
      ),
      q<{
        id: string;
        menu_item_id: string;
        name_snapshot: string;
        quantity: number;
        unit_price_kobo: string;
        line_total_kobo: string;
      }>(
        "select id, menu_item_id, name_snapshot, quantity, unit_price_kobo, line_total_kobo from order_items where order_id = $1 order by name_snapshot",
        [order.id],
      ),
      q<{
        domain: string;
        from_state: string | null;
        to_state: string;
        actor_type: string;
        reason: string | null;
        recorded_at: Date;
      }>(
        "select domain, from_state, to_state, actor_type, reason, recorded_at from order_status_events where order_id = $1 order by recorded_at, id",
        [order.id],
      ),
      q<{
        id: string;
        merchant_reference: string;
        status: string;
        mode: string;
        expected_amount_kobo: string;
        verified_amount_kobo: string | null;
        verified_at: Date | null;
        checkout_url: string | null;
        created_at: Date;
      }>(
        "select id, merchant_reference, status, mode, expected_amount_kobo, verified_amount_kobo, verified_at, checkout_url, created_at from payment_attempts where order_id = $1 order by created_at",
        [order.id],
      ),
      q<{ id: string; type: string; state: string; summary: string }>(
        "select id, type, state, summary from support_cases where order_id = $1 and state <> 'RESOLVED' order by created_at",
        [order.id],
      ),
      one<{ expires_at: Date; live: boolean }>(
        "select expires_at, expires_at > now() as live from reservations where order_id = $1 and state = 'HELD'",
        [order.id],
      ),
      one<{ display_name: string }>(
        "select display_name from users where id = $1",
        [order.student_id],
      ),
    ]);
  const holdLive = !!hold?.live;
  const paid = order.payment_state === "VERIFIED";
  return {
    id: order.id,
    publicReference: order.public_reference,
    kind: order.kind,
    eventRequestId: order.event_request_id,
    vendor: {
      id: order.vendor_id,
      name: vendor?.name ?? "",
      slug: vendor?.slug ?? "",
      locationText: vendor?.location_text ?? "",
      pickupInstructions: vendor?.pickup_instructions ?? "",
    },
    customerLabel:
      viewer === "vendor"
        ? (student?.display_name ?? "Customer").split(" ")[0]!
        : (student?.display_name ?? ""),
    items: items.map((i) => ({
      id: i.id,
      menuItemId: i.menu_item_id,
      name: i.name_snapshot,
      quantity: i.quantity,
      unitPriceKobo: i.unit_price_kobo,
      lineTotalKobo: i.line_total_kobo,
    })),
    subtotalKobo: order.subtotal_kobo,
    feeKobo: order.fee_kobo,
    totalKobo: order.total_kobo,
    currency: order.currency,
    paymentState: order.payment_state,
    allocationState: order.allocation_state,
    fulfillmentState: order.fulfillment_state,
    refundState: order.refund_state,
    display: deriveDisplay(order, holdLive),
    promisedStart: order.promised_start.toISOString(),
    promisedEnd: order.promised_end.toISOString(),
    serviceDate: localDateWAT(order.promised_start),
    holdExpiresAt: hold?.expires_at.toISOString() ?? null,
    holdLive,
    verifiedAt: order.verified_at?.toISOString() ?? null,
    preparingAt: order.preparing_at?.toISOString() ?? null,
    readyAt: order.ready_at?.toISOString() ?? null,
    collectedAt: order.collected_at?.toISOString() ?? null,
    createdAt: order.created_at.toISOString(),
    version: order.version,
    dataMode: order.data_mode,
    payments: attempts.map((a) => ({
      id: a.id,
      merchantReference: a.merchant_reference,
      status: a.status,
      mode: a.mode,
      expectedAmountKobo: a.expected_amount_kobo,
      verifiedAmountKobo: a.verified_amount_kobo,
      verifiedAt: a.verified_at?.toISOString() ?? null,
      checkoutUrl:
        viewer === "student" && a.status === "CHECKOUT_PENDING"
          ? a.checkout_url
          : null,
      createdAt: a.created_at.toISOString(),
    })),
    timeline: events.map((e) => ({
      domain: e.domain,
      from: e.from_state,
      to: e.to_state,
      actorType: e.actor_type,
      reason: e.reason,
      at: e.recorded_at.toISOString(),
    })),
    openCases: cases,
    canCheckout: !paid && holdLive && order.fulfillment_state !== "CANCELLED",
    canCancelUnpaid: !paid && order.fulfillment_state !== "CANCELLED",
    canRequestCancellation:
      paid &&
      ["NOT_STARTED", "EXCEPTION"].includes(order.fulfillment_state) &&
      order.refund_state === "NONE",
    hasPickupCode:
      paid &&
      order.allocation_state === "ALLOCATED" &&
      order.fulfillment_state === "READY",
  };
}

export async function getOrderForStudent(
  studentId: string,
  orderId: string,
): Promise<OrderDto | null> {
  if (!/^[0-9a-f-]{36}$/.test(orderId)) return null;
  const order = await one<OrderRow>(
    "select * from orders where id = $1 and student_id = $2",
    [orderId, studentId],
  );
  return order ? hydrate(order, "student") : null;
}

export async function listStudentOrders(
  studentId: string,
  scope: "active" | "past" | "all" = "all",
  limit = 50,
): Promise<OrderDto[]> {
  const where =
    scope === "active"
      ? "and (fulfillment_state in ('NOT_STARTED','PREPARING','READY','EXCEPTION') or allocation_state = 'EXCEPTION') and fulfillment_state <> 'CANCELLED' and (payment_state = 'VERIFIED' or exists (select 1 from reservations r where r.order_id = orders.id and r.state = 'HELD' and r.expires_at > now()))"
      : scope === "past"
        ? "and (fulfillment_state in ('COLLECTED','NO_SHOW','CANCELLED') or (payment_state <> 'VERIFIED' and not exists (select 1 from reservations r where r.order_id = orders.id and r.state = 'HELD' and r.expires_at > now())))"
        : "";
  // Active orders are listed by pickup window (soonest first); history newest first.
  const order =
    scope === "active" ? "promised_start, created_at" : "created_at desc";
  const rows = await q<OrderRow>(
    `select * from orders where student_id = $1 ${where} order by ${order} limit $2`,
    [studentId, Math.min(limit, 100)],
  );
  return Promise.all(rows.map((r) => hydrate(r, "student")));
}

export async function getOrderForVendor(
  vendorId: string,
  orderId: string,
): Promise<OrderDto | null> {
  if (!/^[0-9a-f-]{36}$/.test(orderId)) return null;
  const order = await one<OrderRow>(
    "select * from orders where id = $1 and vendor_id = $2",
    [orderId, vendorId],
  );
  return order ? hydrate(order, "vendor") : null;
}

export type VendorQueueFilter =
  | "paid_open"
  | "preparing"
  | "ready"
  | "collected"
  | "problems"
  | "holds"
  | "all";

export async function listVendorOrders(
  vendorId: string,
  localDate: string,
  filter: VendorQueueFilter = "paid_open",
  limit = 100,
): Promise<OrderDto[]> {
  const where: Record<VendorQueueFilter, string> = {
    paid_open:
      "and payment_state = 'VERIFIED' and allocation_state = 'ALLOCATED' and fulfillment_state in ('NOT_STARTED','PREPARING','READY')",
    preparing: "and fulfillment_state = 'PREPARING'",
    ready: "and fulfillment_state = 'READY'",
    collected: "and fulfillment_state = 'COLLECTED'",
    problems:
      "and (allocation_state = 'EXCEPTION' or fulfillment_state in ('EXCEPTION','NO_SHOW') or refund_state <> 'NONE')",
    holds:
      "and payment_state <> 'VERIFIED' and exists (select 1 from reservations r where r.order_id = orders.id and r.state = 'HELD' and r.expires_at > now())",
    all: "",
  };
  const rows = await q<OrderRow>(
    `select * from orders where vendor_id = $1 and (promised_start at time zone 'Africa/Lagos')::date = $2::date ${where[filter]} order by promised_start, created_at limit $3`,
    [vendorId, localDate, Math.min(limit, 200)],
  );
  return Promise.all(rows.map((r) => hydrate(r, "vendor")));
}

export interface StudentSummary {
  completedOrders: number;
  activeOrders: number;
  spentKobo: string;
  refundedKobo: string;
}

export async function studentSummary(
  studentId: string,
): Promise<StudentSummary> {
  const row = await one<{
    completed: string;
    active: string;
    spent: string;
    refunded: string;
  }>(
    `select
       (select count(*) from orders where student_id = $1 and fulfillment_state = 'COLLECTED')::text as completed,
       (select count(*) from orders where student_id = $1 and payment_state = 'VERIFIED' and fulfillment_state in ('NOT_STARTED','PREPARING','READY'))::text as active,
       coalesce((select sum(fe.amount_kobo) from financial_entries fe join orders o on o.id = fe.order_id where o.student_id = $1 and fe.entry_type = 'PAYMENT_RECEIVED' and fe.classification = 'PRIMARY'), 0)::text as spent,
       coalesce((select sum(fe.amount_kobo) from financial_entries fe join orders o on o.id = fe.order_id where o.student_id = $1 and fe.entry_type = 'REFUND_CONFIRMED'), 0)::text as refunded`,
    [studentId],
  );
  return {
    completedOrders: Number(row!.completed),
    activeOrders: Number(row!.active),
    spentKobo: row!.spent,
    refundedKobo: row!.refunded,
  };
}

/** Student cancellation: unpaid holds release immediately; paid orders become a support + refund case (no direct capacity change). */
export async function requestCancellation(
  studentId: string,
  orderId: string,
  reason: string,
): Promise<{ kind: "released" | "requested" }> {
  const trimmed = reason.trim().slice(0, 500);
  const order = await one<OrderRow>(
    "select * from orders where id = $1 and student_id = $2",
    [orderId, studentId],
  );
  if (!order) throw new DomainError("NOT_FOUND", "Order not found.");
  if (order.payment_state !== "VERIFIED") {
    await cancelUnpaidHold(studentId, orderId);
    return { kind: "released" };
  }
  if (!["NOT_STARTED", "EXCEPTION"].includes(order.fulfillment_state))
    throw new DomainError(
      "INVALID_TRANSITION",
      "This order is already being prepared or has been handed over; ask the vendor or support directly.",
    );
  if (trimmed.length < 3)
    throw new DomainError(
      "VALIDATION_ERROR",
      "Tell us briefly why you want to cancel.",
    );
  await withTx(async (tx) => {
    const locked = await lockOrder(tx, orderId);
    if (!locked || locked.refund_state !== "NONE")
      throw new DomainError(
        "INVALID_TRANSITION",
        "A cancellation or refund request already exists for this order.",
      );
    await q(
      "update orders set refund_state = 'REQUESTED', version = version + 1, updated_at = now() where id = $1",
      [orderId],
      tx,
    );
    await q(
      "insert into refund_cases (order_id, vendor_id, payment_attempt_id, requested_amount_kobo, reason, requested_by) values ($1, $2, $3, $4, $5, $6)",
      [
        orderId,
        locked.vendor_id,
        locked.primary_payment_attempt_id,
        locked.total_kobo,
        trimmed,
        studentId,
      ],
      tx,
    );
    const actor = { type: "STUDENT" as const, id: studentId };
    await recordStatusEvent(tx, {
      orderId,
      domain: "REFUND",
      from: "NONE",
      to: "REQUESTED",
      actor,
      reason: trimmed,
    });
    await openSupportCase(tx, {
      vendorId: locked.vendor_id,
      orderId,
      type: "CANCELLATION_REQUEST",
      severity: "MEDIUM",
      summary: `Student asked to cancel paid order ${locked.public_reference}: ${trimmed}`,
      dedupeKey: `case:cancel:${orderId}`,
    });
    await enqueueOutbox(tx, "order", orderId, "order.cancellation_requested", {
      vendorId: locked.vendor_id,
    });
    await audit(tx, {
      actor,
      vendorId: locked.vendor_id,
      action: "order.cancellation_request",
      objectType: "order",
      objectId: orderId,
    });
  });
  return { kind: "requested" };
}

export const paymentModeLabel = () => getPaymentProvider().label;
