import { KITCHEN, MANAGERS, PICKUP, rateLimit, requireVendorRole } from "@/lib/auth";
import { one, q, withTx, type Tx } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { formatWindowWAT } from "@/lib/time";
import { notify } from "@/modules/notifications";
import { audit, bumpOrderVersion, enqueueOutbox, lockOrder, openSupportCase, recordStatusEvent, SYSTEM_ACTOR, type Actor, type OrderRow } from "@/modules/orders/common";
import { assertTokenUsable, findToken, formatManualCode, issueToken, manualCodeFor, parsePresentedCode, qrPayload, type TokenRow } from "./tokens";

/** Kitchen and pickup transitions (TRD §6, §7.6). Every transition is version-checked, audited and emits an outbox event. */

async function loadOrderForVendor(tx: Tx, vendorId: string, orderId: string): Promise<OrderRow> {
  const order = await lockOrder(tx, orderId);
  if (!order || order.vendor_id !== vendorId) throw new DomainError("NOT_FOUND", "Order not found.");
  return order;
}

export async function markPreparing(actorId: string, vendorId: string, orderId: string, expectedVersion: number): Promise<OrderRow> {
  await requireVendorRole(actorId, vendorId, KITCHEN);
  return withTx(async (tx) => {
    const order = await loadOrderForVendor(tx, vendorId, orderId);
    if (order.payment_state !== "VERIFIED" || order.allocation_state !== "ALLOCATED") {
      throw new DomainError("INVALID_TRANSITION", "Only paid, allocated orders can be started.");
    }
    if (!["NOT_STARTED", "EXCEPTION"].includes(order.fulfillment_state)) throw new DomainError("INVALID_TRANSITION", `Cannot start an order that is ${order.fulfillment_state.toLowerCase()}.`);
    const updated = await bumpOrderVersion(tx, orderId, expectedVersion, "fulfillment_state = 'PREPARING', preparing_at = coalesce(preparing_at, now())", []);
    const actor: Actor = { type: "STAFF", id: actorId };
    await recordStatusEvent(tx, { orderId, domain: "FULFILLMENT", from: order.fulfillment_state, to: "PREPARING", actor });
    await enqueueOutbox(tx, "order", orderId, "order.preparing", { vendorId });
    await audit(tx, { actor, vendorId, action: "order.prepare", objectType: "order", objectId: orderId });
    return updated;
  });
}

export async function markReady(actorId: string, vendorId: string, orderId: string, expectedVersion: number): Promise<OrderRow> {
  await requireVendorRole(actorId, vendorId, KITCHEN);
  return withTx(async (tx) => {
    const order = await loadOrderForVendor(tx, vendorId, orderId);
    if (order.payment_state !== "VERIFIED" || order.allocation_state !== "ALLOCATED") throw new DomainError("INVALID_TRANSITION", "Only paid, allocated orders can be marked ready.");
    if (order.fulfillment_state !== "PREPARING") throw new DomainError("INVALID_TRANSITION", "Start preparing the order before marking it ready.");
    const updated = await bumpOrderVersion(tx, orderId, expectedVersion, "fulfillment_state = 'READY', ready_at = now()", []);
    await issueToken(tx, updated);
    const actor: Actor = { type: "STAFF", id: actorId };
    await recordStatusEvent(tx, { orderId, domain: "FULFILLMENT", from: "PREPARING", to: "READY", actor });
    const vendor = await one<{ name: string; pickup_instructions: string }>("select name, pickup_instructions from vendors where id = $1", [vendorId], tx);
    await notify(tx, {
      recipientId: order.student_id,
      type: "order.ready",
      orderId,
      title: "Your order is ready for pickup",
      body: `Order ${order.public_reference} at ${vendor?.name ?? "the vendor"} is ready. Collect it during ${formatWindowWAT(order.promised_start, order.promised_end)} and show your pickup code.${vendor?.pickup_instructions ? ` ${vendor.pickup_instructions}` : ""}`,
      link: `/app/orders/${orderId}`,
      dedupeKey: `notif:${orderId}:ready`,
    });
    await enqueueOutbox(tx, "order", orderId, "order.ready", { vendorId });
    await audit(tx, { actor, vendorId, action: "order.ready", objectType: "order", objectId: orderId });
    return updated;
  });
}

export async function markException(actorId: string, vendorId: string, orderId: string, expectedVersion: number, reason: string): Promise<OrderRow> {
  await requireVendorRole(actorId, vendorId, MANAGERS);
  const trimmed = reason.trim();
  if (trimmed.length < 3 || trimmed.length > 300) throw new DomainError("VALIDATION_ERROR", "Give a short reason (3–300 characters).");
  return withTx(async (tx) => {
    const order = await loadOrderForVendor(tx, vendorId, orderId);
    if (!["NOT_STARTED", "PREPARING", "READY"].includes(order.fulfillment_state)) throw new DomainError("INVALID_TRANSITION", "This order cannot be marked as an exception.");
    const updated = await bumpOrderVersion(tx, orderId, expectedVersion, "fulfillment_state = 'EXCEPTION'", []);
    await q("update collection_tokens set revoked_at = now() where order_id = $1 and revoked_at is null and redeemed_at is null", [orderId], tx);
    const actor: Actor = { type: "STAFF", id: actorId };
    await recordStatusEvent(tx, { orderId, domain: "FULFILLMENT", from: order.fulfillment_state, to: "EXCEPTION", actor, reason: trimmed });
    await openSupportCase(tx, { vendorId, orderId, type: "FULFILMENT_EXCEPTION", severity: "HIGH", summary: `Vendor cannot fulfil order ${order.public_reference}: ${trimmed}`, dedupeKey: `case:fulfil:${orderId}:${updated.version}` });
    await notify(tx, {
      recipientId: order.student_id,
      type: "order.exception",
      orderId,
      title: "There is a problem with your order",
      body: `The vendor reported an issue with order ${order.public_reference}: "${trimmed}". Support will follow up about an alternative or refund.`,
      link: `/app/orders/${orderId}`,
      dedupeKey: `notif:${orderId}:exception:${updated.version}`,
    });
    await enqueueOutbox(tx, "order", orderId, "order.exception", { vendorId });
    await audit(tx, { actor, vendorId, action: "order.exception", objectType: "order", objectId: orderId, metadata: { reason: trimmed } });
    return updated;
  });
}

/** Flags READY orders whose window + grace has passed. Preserves paid/uncollected state; never auto-refunds. */
export async function flagNoShows(limit = 50): Promise<number> {
  const rows = await q<{ id: string; vendor_id: string; public_reference: string; student_id: string; version: number }>(
    `select o.id, o.vendor_id, o.public_reference, o.student_id, o.version from orders o join vendors v on v.id = o.vendor_id
      where o.fulfillment_state = 'READY' and o.promised_end + make_interval(mins => v.grace_minutes) < now() order by o.promised_end limit $1`,
    [limit],
  );
  let flagged = 0;
  for (const r of rows) {
    await withTx(async (tx) => {
      const order = await lockOrder(tx, r.id);
      if (!order || order.fulfillment_state !== "READY" || order.version !== r.version) return;
      await bumpOrderVersion(tx, r.id, r.version, "fulfillment_state = 'NO_SHOW'", []);
      await recordStatusEvent(tx, { orderId: r.id, domain: "FULFILLMENT", from: "READY", to: "NO_SHOW", actor: SYSTEM_ACTOR, reason: "grace_period_elapsed" });
      await openSupportCase(tx, { vendorId: r.vendor_id, orderId: r.id, type: "NO_SHOW", severity: "MEDIUM", summary: `Order ${r.public_reference} was ready but not collected within the grace period. Paid and uncollected; decide on recovery or refund per vendor policy.`, dedupeKey: `case:noshow:${r.id}` });
      await notify(tx, { recipientId: r.student_id, type: "order.no_show", orderId: r.id, title: "Your order was not collected", body: `Order ${r.public_reference} was ready but not collected in time. Contact the vendor or support about recovery or a refund.`, link: `/app/orders/${r.id}`, dedupeKey: `notif:${r.id}:no_show` });
      await enqueueOutbox(tx, "order", r.id, "order.no_show", { vendorId: r.vendor_id });
      flagged++;
    });
  }
  return flagged;
}

// ---------------------------------------------------------------------------
// Student-facing token access
// ---------------------------------------------------------------------------
export interface CollectionTokenDto {
  qrPayload: string;
  manualCode: string;
  expiresAt: string;
  issuedAt: string;
}

export async function getCollectionToken(studentId: string, orderId: string): Promise<CollectionTokenDto> {
  const order = await one<OrderRow>("select * from orders where id = $1", [orderId]);
  if (!order || order.student_id !== studentId) throw new DomainError("NOT_FOUND", "Order not found.");
  if (order.payment_state !== "VERIFIED" || order.allocation_state !== "ALLOCATED" || order.fulfillment_state !== "READY") {
    throw new DomainError("INVALID_TRANSITION", "A pickup code is available once your order is ready.");
  }
  let token = await one<TokenRow>("select * from collection_tokens where order_id = $1 and revoked_at is null and redeemed_at is null", [orderId]);
  if (!token || token.expires_at.getTime() <= Date.now()) token = await rotateCollectionToken(studentId, orderId, true);
  return { qrPayload: qrPayload(token), manualCode: formatManualCode(manualCodeFor(token.id)), expiresAt: token.expires_at.toISOString(), issuedAt: token.issued_at.toISOString() };
}

export async function rotateCollectionToken(studentId: string, orderId: string, internal = false): Promise<TokenRow> {
  if (!internal) await rateLimit(`rotate:${studentId}`, 10, 600);
  return withTx(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (!order || order.student_id !== studentId) throw new DomainError("NOT_FOUND", "Order not found.");
    if (order.fulfillment_state !== "READY") throw new DomainError("INVALID_TRANSITION", "A pickup code is available once your order is ready.");
    const token = await issueToken(tx, order);
    await audit(tx, { actor: { type: "STUDENT", id: studentId }, vendorId: order.vendor_id, action: "token.rotate", objectType: "order", objectId: orderId });
    return token;
  });
}

// ---------------------------------------------------------------------------
// Staff validation and redemption
// ---------------------------------------------------------------------------
export interface PickupPreview {
  orderId: string;
  publicReference: string;
  customerLabel: string;
  window: string;
  items: Array<{ name: string; quantity: number }>;
  readyAt: string | null;
  tokenExpiresAt: string;
}

async function logCollectionEvent(tx: Tx | undefined, e: { orderId: string | null; vendorId: string; tokenId: string | null; staffId: string; result: string; idempotencyKey?: string | null }) {
  await q(
    "insert into collection_events (order_id, vendor_id, token_id, staff_id, result, idempotency_key) values ($1, $2, $3, $4, $5, $6)",
    [e.orderId, e.vendorId, e.tokenId, e.staffId, e.result, e.idempotencyKey ?? null],
    tx,
  );
}

/**
 * Resolves a presented code to a usable token for this vendor, or throws a safe error.
 * Failures are logged outside the caller's transaction so they survive its rollback.
 * With `tx`, locks the order first and then re-reads the token FOR UPDATE (canonical lock order).
 */
type FailureEvent = Parameters<typeof logCollectionEvent>[1];

async function resolveToken(tx: Tx | undefined, staffId: string, vendorId: string, code: string, fail: (e: FailureEvent) => Promise<void>): Promise<{ token: TokenRow; order: OrderRow }> {
  const lookup = parsePresentedCode(code);
  if (lookup.kind === "invalid") {
    await fail({ orderId: null, vendorId, tokenId: null, staffId, result: lookup.reason === "TOKEN_EXPIRED" ? "EXPIRED" : "INVALID" });
    throw new DomainError(lookup.reason, lookup.reason === "TOKEN_EXPIRED" ? "This code has expired. The customer can refresh it from their order." : "That code is not valid.");
  }
  let token = await findToken(undefined, lookup, false);
  if (!token) {
    await fail({ orderId: null, vendorId, tokenId: null, staffId, result: "INVALID" });
    throw new DomainError("TOKEN_INVALID", "That code is not valid.");
  }
  if (token.vendor_id !== vendorId) {
    await fail({ orderId: null, vendorId, tokenId: null, staffId, result: "WRONG_VENDOR" });
    throw new DomainError("TOKEN_INVALID", "This code belongs to an order from a different vendor.");
  }
  let order: OrderRow | undefined;
  if (tx) {
    order = await lockOrder(tx, token.order_id);
    token = (await one<TokenRow>("select * from collection_tokens where id = $1 for update", [token.id], tx)) ?? token;
  } else {
    order = await one<OrderRow>("select * from orders where id = $1", [token.order_id]);
  }
  if (!order) throw new Error("token references missing order");
  if (token.redeemed_at) {
    await fail({ orderId: order.id, vendorId, tokenId: token.id, staffId, result: "ALREADY_COLLECTED" });
    throw new DomainError("ALREADY_COLLECTED", `Order ${order.public_reference} was already collected at ${order.collected_at?.toISOString() ?? "an earlier time"}.`, { collectedAt: order.collected_at?.toISOString() });
  }
  try {
    assertTokenUsable(token);
  } catch (err) {
    await fail({ orderId: order.id, vendorId, tokenId: token.id, staffId, result: (err as DomainError).code === "TOKEN_EXPIRED" ? "EXPIRED" : "REVOKED" });
    throw err;
  }
  if (order.payment_state !== "VERIFIED" || order.allocation_state !== "ALLOCATED" || order.fulfillment_state !== "READY") {
    await fail({ orderId: order.id, vendorId, tokenId: token.id, staffId, result: "NOT_READY" });
    throw new DomainError("INVALID_TRANSITION", `Order ${order.public_reference} is not ready for handover (${order.fulfillment_state.toLowerCase().replace("_", " ")}).`);
  }
  return { token, order };
}

async function previewFor(tx: Tx | undefined, order: OrderRow, token: TokenRow): Promise<PickupPreview> {
  const items = await q<{ name_snapshot: string; quantity: number }>("select name_snapshot, quantity from order_items where order_id = $1 order by name_snapshot", [order.id], tx);
  const student = await one<{ display_name: string }>("select display_name from users where id = $1", [order.student_id], tx);
  return {
    orderId: order.id,
    publicReference: order.public_reference,
    customerLabel: (student?.display_name ?? "Customer").split(" ")[0]!,
    window: formatWindowWAT(order.promised_start, order.promised_end),
    items: items.map((i) => ({ name: i.name_snapshot, quantity: i.quantity })),
    readyAt: order.ready_at?.toISOString() ?? null,
    tokenExpiresAt: token.expires_at.toISOString(),
  };
}

export async function validatePickupCode(staffId: string, vendorId: string, code: string): Promise<PickupPreview> {
  await requireVendorRole(staffId, vendorId, PICKUP);
  await rateLimit(`scan:${staffId}`, 30, 60);
  await rateLimit(`scan:vendor:${vendorId}`, 120, 60);
  const { token, order } = await resolveToken(undefined, staffId, vendorId, code, (e) => logCollectionEvent(undefined, e));
  return previewFor(undefined, order, token);
}

export interface RedeemResult extends PickupPreview {
  collectedAt: string;
  replayed: boolean;
}

export async function redeemPickupCode(staffId: string, vendorId: string, code: string, idempotencyKey: string): Promise<RedeemResult> {
  await requireVendorRole(staffId, vendorId, PICKUP);
  await rateLimit(`redeem:${staffId}`, 30, 60);
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(idempotencyKey)) throw new DomainError("VALIDATION_ERROR", "A valid Idempotency-Key header is required.");

  // Idempotent replay: the same staff member retrying the same request gets the same answer.
  const prior = await one<{ order_id: string; token_id: string; recorded_at: Date }>(
    "select order_id, token_id, recorded_at from collection_events where staff_id = $1 and idempotency_key = $2 and result = 'SUCCESS'",
    [staffId, idempotencyKey],
  );
  if (prior) {
    const order = (await one<OrderRow>("select * from orders where id = $1", [prior.order_id]))!;
    const token = (await one<TokenRow>("select * from collection_tokens where id = $1", [prior.token_id]))!;
    return { ...(await previewFor(undefined, order, token)), collectedAt: prior.recorded_at.toISOString(), replayed: true };
  }

  // Failed attempts are logged after the transaction ends: logging inside it would wait on the order lock
  // (FK check) that the transaction itself holds, and a rollback would discard the row anyway.
  const deferred: FailureEvent[] = [];
  try {
    return await withTx(async (tx) => {
      deferred.length = 0;
      const { token, order } = await resolveToken(tx, staffId, vendorId, code, async (e) => {
        deferred.push(e);
      });
      return redeemTx(tx, staffId, vendorId, token, order, idempotencyKey);
    });
  } finally {
    for (const e of deferred) await logCollectionEvent(undefined, e);
  }
}

async function redeemTx(tx: Tx, staffId: string, vendorId: string, token: TokenRow, order: OrderRow, idempotencyKey: string): Promise<RedeemResult> {
  {
    const redeemed = await q("update collection_tokens set redeemed_at = now(), redeemed_by = $2 where id = $1 and redeemed_at is null and revoked_at is null returning id", [token.id, staffId], tx);
    if (redeemed.length !== 1) throw new DomainError("ALREADY_COLLECTED", `Order ${order.public_reference} was already collected.`);
    const updated = await bumpOrderVersion(tx, order.id, order.version, "fulfillment_state = 'COLLECTED', collected_at = now()", []);
    await logCollectionEvent(tx, { orderId: order.id, vendorId, tokenId: token.id, staffId, result: "SUCCESS", idempotencyKey });
    const actor: Actor = { type: "STAFF", id: staffId };
    await recordStatusEvent(tx, { orderId: order.id, domain: "FULFILLMENT", from: "READY", to: "COLLECTED", actor });
    await notify(tx, { recipientId: order.student_id, type: "order.collected", orderId: order.id, title: "Enjoy your meal", body: `Order ${order.public_reference} was handed over. Thanks for ordering ahead.`, link: `/app/orders/${order.id}`, dedupeKey: `notif:${order.id}:collected` });
    await enqueueOutbox(tx, "order", order.id, "order.collected", { vendorId });
    await audit(tx, { actor, vendorId, action: "order.collect", objectType: "order", objectId: order.id, metadata: { tokenId: token.id } });
    return { ...(await previewFor(tx, updated, token)), collectedAt: updated.collected_at!.toISOString(), replayed: false };
  }
}

export async function recordArrival(staffId: string, vendorId: string, orderId: string): Promise<void> {
  await requireVendorRole(staffId, vendorId, PICKUP);
  const order = await one<OrderRow>("select * from orders where id = $1 and vendor_id = $2", [orderId, vendorId]);
  if (!order) throw new DomainError("NOT_FOUND", "Order not found.");
  await q("insert into arrival_events (order_id, recorded_by, provenance) values ($1, $2, 'STAFF')", [orderId, staffId]);
}
