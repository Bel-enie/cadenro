import { createHash } from "node:crypto";
import { z } from "zod";
import { config } from "@/lib/config";
import { one, q, withTx, type Tx } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { koboToString, toKobo } from "@/lib/money";
import {
  audit,
  enqueueOutbox,
  lockBudgets,
  lockOrderGraph,
  lockServiceDay,
  lockSlot,
  newPublicReference,
  recordStatusEvent,
  releaseHeld,
  SYSTEM_ACTOR,
  applyBudgetDelta,
  applySlotDelta,
} from "@/modules/orders/common";

/**
 * Atomic capacity holds (TRD §7.1) and exactly-once expiry (TRD §7.5).
 * Prices, fees and totals are computed here from the vendor's current menu; client amounts are never read.
 */

export const holdInputSchema = z.object({
  vendorId: z.uuid(),
  slotId: z.uuid(),
  items: z
    .array(z.object({ menuItemId: z.uuid(), quantity: z.number().int().min(1).max(10), menuVersion: z.number().int().min(1) }))
    .min(1)
    .max(6)
    .refine((items) => new Set(items.map((i) => i.menuItemId)).size === items.length, "Duplicate items in cart"),
});
export type HoldInput = z.infer<typeof holdInputSchema>;

export interface HoldResult {
  orderId: string;
  publicReference: string;
  reservationId: string;
  expiresAt: string;
  subtotalKobo: string;
  feeKobo: string;
  totalKobo: string;
  currency: "NGN";
  version: number;
  promisedStart: string;
  promisedEnd: string;
  replayed: boolean;
}

const MAX_PORTIONS_PER_ORDER = 20;

function requestHash(input: HoldInput): string {
  const canonical = JSON.stringify({
    vendorId: input.vendorId,
    slotId: input.slotId,
    items: [...input.items].sort((a, b) => a.menuItemId.localeCompare(b.menuItemId)),
  });
  return createHash("sha256").update(canonical).digest("hex");
}

export async function createHold(studentId: string, raw: unknown, idempotencyKey: string): Promise<HoldResult> {
  const parsed = holdInputSchema.safeParse(raw);
  if (!parsed.success) throw new DomainError("VALIDATION_ERROR", "Your cart could not be validated.", { issues: parsed.error.issues.map((i) => i.message) });
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(idempotencyKey)) throw new DomainError("VALIDATION_ERROR", "A valid Idempotency-Key header is required.");
  const input = parsed.data;
  const hash = requestHash(input);

  try {
    return await withTx((tx) => holdTx(tx, studentId, input, idempotencyKey, hash));
  } catch (err) {
    // One opportunistic cleanup of expired holds, then a single retry (TRD §7.1).
    if (err instanceof DomainError && err.code === "CAPACITY_CONFLICT") {
      const released = await expireDueHolds(input.vendorId);
      if (released > 0) return withTx((tx) => holdTx(tx, studentId, input, idempotencyKey, hash));
    }
    throw err;
  }
}

async function holdTx(tx: Tx, studentId: string, input: HoldInput, idempotencyKey: string, hash: string): Promise<HoldResult> {
  // Serialize concurrent requests with the same idempotency key.
  await q("select pg_advisory_xact_lock(hashtext($1))", [`hold:${studentId}:${idempotencyKey}`], tx);
  const prior = await one<{ request_hash: string; response: HoldResult }>(
    "select request_hash, response from idempotency_keys where scope = $1 and operation = 'hold' and key = $2 and expires_at > now()",
    [studentId, idempotencyKey],
    tx,
  );
  if (prior) {
    if (prior.request_hash !== hash) throw new DomainError("IDEMPOTENCY_CONFLICT", "This idempotency key was already used for a different cart.");
    return { ...prior.response, replayed: true };
  }

  const cfg = config();
  const vendor = await one<{
    id: string;
    status: string;
    published: boolean;
    sales_paused: boolean;
    is_demo: boolean;
    min_lead_minutes: number;
    policy_version: number;
  }>("select id, status, published, sales_paused, is_demo, min_lead_minutes, policy_version from vendors where id = $1", [input.vendorId], tx);
  if (!vendor || vendor.status !== "APPROVED" || !vendor.published) throw new DomainError("NOT_FOUND", "That vendor is not taking orders.");
  if (vendor.sales_paused) throw new DomainError("CAPACITY_CONFLICT", "This vendor has paused sales for now.", { retryable: true });
  if (vendor.is_demo !== (cfg.DATA_MODE === "demo")) throw new DomainError("NOT_FOUND", "That vendor is not available in this environment.");

  const slotPeek = await one<{ service_day_id: string; vendor_id: string }>("select service_day_id, vendor_id from pickup_slots where id = $1", [input.slotId], tx);
  if (!slotPeek || slotPeek.vendor_id !== vendor.id) throw new DomainError("VALIDATION_ERROR", "That pickup window does not belong to this vendor.");

  const day = await lockServiceDay(tx, slotPeek.service_day_id);
  if (!day || day.status !== "OPEN") throw new DomainError("CAPACITY_CONFLICT", "This service day is closed.");
  const slot = await lockSlot(tx, input.slotId);
  if (!slot || !slot.active) throw new DomainError("CAPACITY_CONFLICT", "That pickup window is no longer available.");
  const nowRow = await one<{ now: Date }>("select now() as now", [], tx);
  const now = nowRow!.now.getTime();
  if (slot.start_at.getTime() - now < vendor.min_lead_minutes * 60_000) {
    throw new DomainError("CAPACITY_CONFLICT", `Orders for this window must be placed at least ${vendor.min_lead_minutes} minutes before it starts.`);
  }

  const menu = await q<{ id: string; name: string; price_kobo: string; version: number; active: boolean; prep_minutes: number; batch_capacity: number }>(
    "select id, name, price_kobo, version, active, prep_minutes, batch_capacity from menu_items where vendor_id = $1 and id = any($2::uuid[]) and archived_at is null",
    [vendor.id, input.items.map((i) => i.menuItemId)],
    tx,
  );
  const changed: string[] = [];
  for (const line of input.items) {
    const m = menu.find((x) => x.id === line.menuItemId);
    if (!m || !m.active) throw new DomainError("PRICE_CHANGED", "An item in your cart is no longer available.", { menuItemId: line.menuItemId, reason: "unavailable" });
    if (m.version !== line.menuVersion) changed.push(m.name);
  }
  if (changed.length) throw new DomainError("PRICE_CHANGED", `The menu changed for: ${changed.join(", ")}. Please review the new prices.`, { items: changed });

  const totalPortions = input.items.reduce((n, i) => n + i.quantity, 0);
  if (totalPortions > MAX_PORTIONS_PER_ORDER) throw new DomainError("VALIDATION_ERROR", `Orders are limited to ${MAX_PORTIONS_PER_ORDER} portions.`);

  const budgetsUnlocked = await q<{ id: string; menu_item_id: string }>(
    "select id, menu_item_id from portion_budgets where service_day_id = $1 and menu_item_id = any($2::uuid[])",
    [day.id, input.items.map((i) => i.menuItemId)],
    tx,
  );
  if (budgetsUnlocked.length !== input.items.length) throw new DomainError("CAPACITY_CONFLICT", "Some items are not on sale for that day.");
  const budgets = await lockBudgets(tx, budgetsUnlocked.map((b) => b.id));

  const slotAvailable = slot.total_units - slot.held_units - slot.allocated_units;
  if (slotAvailable < totalPortions) {
    throw new DomainError("CAPACITY_CONFLICT", slotAvailable > 0 ? `Only ${slotAvailable} ${slotAvailable === 1 ? "portion fits" : "portions fit"} in that pickup window.` : "That pickup window is full.", {
      slotAvailable,
      retryable: false,
    });
  }
  for (const line of input.items) {
    const b = budgets.find((x) => x.menu_item_id === line.menuItemId)!;
    const available = b.total_portions - b.held_portions - b.allocated_portions;
    if (available < line.quantity) {
      const name = menu.find((m) => m.id === line.menuItemId)!.name;
      throw new DomainError("CAPACITY_CONFLICT", available > 0 ? `Only ${available} ${available === 1 ? "portion" : "portions"} of ${name} left.` : `${name} is sold out for that day.`, {
        menuItemId: line.menuItemId,
        available,
      });
    }
  }

  // Totals in integer kobo, server-side only.
  let subtotal = 0n;
  for (const line of input.items) subtotal += toKobo(menu.find((m) => m.id === line.menuItemId)!.price_kobo) * BigInt(line.quantity);
  const fee = BigInt(cfg.PLATFORM_FEE_KOBO);
  const total = subtotal + fee;

  const order = await one<{ id: string; version: number; promised_start: Date; promised_end: Date }>(
    `insert into orders (public_reference, student_id, vendor_id, service_day_id, slot_id, subtotal_kobo, fee_kobo, total_kobo,
                         allocation_state, promised_start, promised_end, policy_version, data_mode)
     values ($1, $2, $3, $4, $5, $6, $7, $8, 'HELD', $9, $10, $11, $12) returning id, version, promised_start, promised_end`,
    [newPublicReference(), studentId, vendor.id, day.id, slot.id, koboToString(subtotal), koboToString(fee), koboToString(total), slot.start_at, slot.end_at, vendor.policy_version, cfg.DATA_MODE],
    tx,
  );
  const orderId = order!.id;
  const publicReference = (await one<{ public_reference: string }>("select public_reference from orders where id = $1", [orderId], tx))!.public_reference;

  const reservation = await one<{ id: string; expires_at: Date }>(
    "insert into reservations (order_id, slot_id, state, expires_at) values ($1, $2, 'HELD', now() + make_interval(secs => $3)) returning id, expires_at",
    [orderId, slot.id, cfg.HOLD_TTL_SECONDS],
    tx,
  );

  for (const line of input.items) {
    const m = menu.find((x) => x.id === line.menuItemId)!;
    const b = budgets.find((x) => x.menu_item_id === line.menuItemId)!;
    await q(
      `insert into order_items (order_id, vendor_id, menu_item_id, portion_budget_id, name_snapshot, unit_price_kobo, quantity, line_total_kobo, menu_version, prep_minutes, batch_capacity)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [orderId, vendor.id, m.id, b.id, m.name, m.price_kobo, line.quantity, koboToString(toKobo(m.price_kobo) * BigInt(line.quantity)), m.version, m.prep_minutes, m.batch_capacity],
      tx,
    );
    await q("insert into reservation_items (reservation_id, portion_budget_id, quantity) values ($1, $2, $3)", [reservation!.id, b.id, line.quantity], tx);
    if (!(await applyBudgetDelta(tx, b.id, line.quantity, 0))) throw new DomainError("CAPACITY_CONFLICT", `${m.name} just sold out.`);
  }
  if (!(await applySlotDelta(tx, slot.id, totalPortions, 0))) throw new DomainError("CAPACITY_CONFLICT", "That pickup window just filled up.");

  const actor = { type: "STUDENT" as const, id: studentId };
  await recordStatusEvent(tx, { orderId, domain: "ALLOCATION", from: "NONE", to: "HELD", actor });
  await enqueueOutbox(tx, "order", orderId, "order.held", { vendorId: vendor.id });
  await audit(tx, { actor, vendorId: vendor.id, action: "order.hold", objectType: "order", objectId: orderId, metadata: { portions: totalPortions } });

  const result: HoldResult = {
    orderId,
    publicReference,
    reservationId: reservation!.id,
    expiresAt: reservation!.expires_at.toISOString(),
    subtotalKobo: koboToString(subtotal),
    feeKobo: koboToString(fee),
    totalKobo: koboToString(total),
    currency: "NGN",
    version: order!.version,
    promisedStart: order!.promised_start.toISOString(),
    promisedEnd: order!.promised_end.toISOString(),
    replayed: false,
  };
  await q(
    "insert into idempotency_keys (scope, operation, key, request_hash, response) values ($1, 'hold', $2, $3, $4)",
    [studentId, idempotencyKey, hash, JSON.stringify(result)],
    tx,
  );
  return result;
}

/**
 * Releases one expired hold exactly once. Uses the database clock. Safe to call repeatedly and concurrently
 * with payment verification: if payment converted the hold first this is a no-op.
 */
export async function expireHold(orderId: string): Promise<boolean> {
  return withTx(async (tx) => {
    const g = await lockOrderGraph(tx, orderId);
    if (!g || !g.reservation || g.reservation.state !== "HELD") return false;
    const due = await one<{ due: boolean }>("select expires_at <= now() as due from reservations where id = $1", [g.reservation.id], tx);
    if (!due?.due) return false;

    await releaseHeld(tx, g);
    await q("update reservations set state = 'RELEASED', release_reason = 'EXPIRED', resolved_at = now() where id = $1 and state = 'HELD'", [g.reservation.id], tx);
    if (g.order.allocation_state === "HELD") {
      await q("update orders set allocation_state = 'RELEASED', version = version + 1, updated_at = now() where id = $1", [orderId], tx);
      await recordStatusEvent(tx, { orderId, domain: "ALLOCATION", from: "HELD", to: "RELEASED", actor: SYSTEM_ACTOR, reason: "hold_expired" });
    }
    await enqueueOutbox(tx, "order", orderId, "order.hold_expired", { vendorId: g.order.vendor_id });
    await audit(tx, { actor: SYSTEM_ACTOR, vendorId: g.order.vendor_id, action: "hold.expire", objectType: "order", objectId: orderId });
    return true;
  });
}

/** Finds due holds (optionally for one vendor) and expires each in its own transaction. Returns count released. */
export async function expireDueHolds(vendorId?: string, limit = 50): Promise<number> {
  const rows = await q<{ order_id: string }>(
    `select r.order_id from reservations r join orders o on o.id = r.order_id
      where r.state = 'HELD' and r.expires_at <= now() and ($1::uuid is null or o.vendor_id = $1)
      order by r.expires_at limit $2`,
    [vendorId ?? null, limit],
  );
  let released = 0;
  for (const r of rows) if (await expireHold(r.order_id)) released++;
  return released;
}

/** Student cancels an unpaid hold: releases capacity immediately. Paid orders go through requestCancellation instead. */
export async function cancelUnpaidHold(studentId: string, orderId: string): Promise<void> {
  await withTx(async (tx) => {
    const g = await lockOrderGraph(tx, orderId);
    if (!g || g.order.student_id !== studentId) throw new DomainError("NOT_FOUND", "Order not found.");
    if (g.order.payment_state === "VERIFIED") throw new DomainError("INVALID_TRANSITION", "Paid orders cannot be cancelled directly; request a cancellation instead.");
    if (g.order.fulfillment_state === "CANCELLED") return;
    if (g.reservation?.state === "HELD") {
      await releaseHeld(tx, g);
      await q("update reservations set state = 'RELEASED', release_reason = 'CANCELLED', resolved_at = now() where id = $1 and state = 'HELD'", [g.reservation.id], tx);
    }
    await q(
      "update orders set allocation_state = case when allocation_state = 'HELD' then 'RELEASED' else allocation_state end, fulfillment_state = 'CANCELLED', version = version + 1, updated_at = now() where id = $1",
      [orderId],
      tx,
    );
    const actor = { type: "STUDENT" as const, id: studentId };
    await recordStatusEvent(tx, { orderId, domain: "FULFILLMENT", from: g.order.fulfillment_state, to: "CANCELLED", actor, reason: "cancelled_before_payment" });
    await enqueueOutbox(tx, "order", orderId, "order.cancelled", { vendorId: g.order.vendor_id });
    await audit(tx, { actor, vendorId: g.order.vendor_id, action: "order.cancel_unpaid", objectType: "order", objectId: orderId });
  });
}
