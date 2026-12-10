import { getMembership, platformRoles, requirePlatformRole } from "@/lib/auth";
import { config } from "@/lib/config";
import { one, q, withTx } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { toKobo } from "@/lib/money";
import { notify } from "@/modules/notifications";
import { platformAccountRef } from "@/modules/payments";
import { audit, lockOrder, recordStatusEvent } from "@/modules/orders/common";

/** Support/admin console: case queue, resolutions, evidence-backed manual refunds, merchant approval, audit (F13). */

const PAYMENT_CASE_TYPES = new Set(["AMOUNT_MISMATCH", "EXCESS_PAYMENT", "UNMATCHED_PAYMENT", "MERCHANT_UNCONFIRMED", "PAID_UNALLOCATED"]);

export interface CaseDto {
  id: string;
  vendorId: string | null;
  vendorName: string | null;
  orderId: string | null;
  publicReference: string | null;
  paymentAttemptId: string | null;
  type: string;
  severity: string;
  state: string;
  summary: string;
  resolution: string | null;
  createdAt: string;
  resolvedAt: string | null;
  version: number;
}

const mapCase = (c: {
  id: string; vendor_id: string | null; vendor_name: string | null; order_id: string | null; public_reference: string | null; payment_attempt_id: string | null; type: string; severity: string; state: string; summary: string; resolution: string | null; created_at: Date; resolved_at: Date | null; version: number;
}): CaseDto => ({
  id: c.id, vendorId: c.vendor_id, vendorName: c.vendor_name, orderId: c.order_id, publicReference: c.public_reference, paymentAttemptId: c.payment_attempt_id, type: c.type, severity: c.severity, state: c.state, summary: c.summary, resolution: c.resolution, createdAt: c.created_at.toISOString(), resolvedAt: c.resolved_at?.toISOString() ?? null, version: c.version,
});

const CASE_SQL = `select c.*, v.name as vendor_name, o.public_reference from support_cases c left join vendors v on v.id = c.vendor_id left join orders o on o.id = c.order_id`;

export async function listCases(actorId: string, filter: { vendorId?: string; state?: "open" | "resolved" | "all" } = {}): Promise<CaseDto[]> {
  const roles = await platformRoles(actorId);
  let vendorScope: string | null = null;
  if (!roles.length) {
    if (!filter.vendorId) throw new DomainError("FORBIDDEN", "Support or admin access is required.");
    const m = await getMembership(actorId, filter.vendorId);
    if (!m || !["OWNER", "MANAGER"].includes(m.role)) throw new DomainError("FORBIDDEN", "Only vendor owners and managers can see cases.");
    vendorScope = filter.vendorId;
  } else if (filter.vendorId) vendorScope = filter.vendorId;
  const stateSql = filter.state === "resolved" ? "and c.state = 'RESOLVED'" : filter.state === "all" ? "" : "and c.state <> 'RESOLVED'";
  const rows = await q<Parameters<typeof mapCase>[0]>(`${CASE_SQL} where ($1::uuid is null or c.vendor_id = $1) ${stateSql} order by c.severity = 'HIGH' desc, c.created_at desc limit 200`, [vendorScope]);
  return rows.map(mapCase);
}

export async function getCase(actorId: string, caseId: string): Promise<CaseDto | null> {
  if (!/^[0-9a-f-]{36}$/.test(caseId)) return null;
  const row = await one<Parameters<typeof mapCase>[0]>(`${CASE_SQL} where c.id = $1`, [caseId]);
  if (!row) return null;
  const roles = await platformRoles(actorId);
  if (!roles.length) {
    const m = row.vendor_id ? await getMembership(actorId, row.vendor_id) : null;
    if (!m || !["OWNER", "MANAGER"].includes(m.role)) throw new DomainError("FORBIDDEN", "You cannot view this case.");
  }
  return mapCase(row);
}

/** Resolving a case records a decision; it never marks money as received or an order as paid (T22). */
export async function resolveCase(actorId: string, caseId: string, version: number, resolution: string): Promise<CaseDto> {
  const text = resolution.trim();
  if (text.length < 5 || text.length > 1000) throw new DomainError("VALIDATION_ERROR", "Describe the resolution (5–1000 characters).");
  const existing = await getCase(actorId, caseId);
  if (!existing) throw new DomainError("NOT_FOUND", "Case not found.");
  const roles = await platformRoles(actorId);
  if (!roles.length && PAYMENT_CASE_TYPES.has(existing.type)) throw new DomainError("FORBIDDEN", "Payment cases are resolved by Cadenro support.");
  return withTx(async (tx) => {
    const updated = await one<{ id: string }>(
      "update support_cases set state = 'RESOLVED', resolution = $3, resolved_by = $4, resolved_at = now(), version = version + 1 where id = $1 and version = $2 and state <> 'RESOLVED' returning id",
      [caseId, version, text, actorId],
      tx,
    );
    if (!updated) throw new DomainError("STALE_VERSION", "This case changed or was already resolved. Refresh.");
    if (existing.type === "PAID_UNALLOCATED" && existing.orderId) {
      const order = await lockOrder(tx, existing.orderId);
      if (order?.allocation_state === "EXCEPTION") {
        await q("update orders set allocation_state = 'RESOLVED', version = version + 1, updated_at = now() where id = $1", [order.id], tx);
        await recordStatusEvent(tx, { orderId: order.id, domain: "ALLOCATION", from: "EXCEPTION", to: "RESOLVED", actor: { type: "SUPPORT", id: actorId }, reason: text.slice(0, 200) });
      }
    }
    if (existing.orderId) {
      const o = await one<{ student_id: string; public_reference: string }>("select student_id, public_reference from orders where id = $1", [existing.orderId], tx);
      if (o) await notify(tx, { recipientId: o.student_id, type: "case.resolved", orderId: existing.orderId, title: `Update on order ${o.public_reference}`, body: text, link: `/app/orders/${existing.orderId}`, dedupeKey: `notif:case:${caseId}:resolved` });
    }
    await audit(tx, { actor: { type: roles.length ? "SUPPORT" : "STAFF", id: actorId }, vendorId: existing.vendorId, action: "case.resolve", objectType: "support_case", objectId: caseId, metadata: { type: existing.type } });
    return (await getCase(actorId, caseId))!;
  });
}

/**
 * Records a refund that was confirmed outside the system (provider dashboard, bank transfer) with evidence.
 * Admin only. This is the only way a REFUND_CONFIRMED ledger entry is created in P0; a request is never a refund.
 */
export async function recordConfirmedRefund(actorId: string, refundCaseId: string, amountKobo: string, providerRef: string, evidenceRef: string): Promise<void> {
  await requirePlatformRole(actorId, ["ADMIN"]);
  const amount = toKobo(amountKobo);
  if (amount <= 0n) throw new DomainError("VALIDATION_ERROR", "Refund amount must be positive.");
  if (providerRef.trim().length < 3 || evidenceRef.trim().length < 3) throw new DomainError("VALIDATION_ERROR", "A provider reference and an evidence reference are required.");
  await withTx(async (tx) => {
    const rc = await one<{ id: string; order_id: string; vendor_id: string; state: string; payment_attempt_id: string | null }>("select id, order_id, vendor_id, state, payment_attempt_id from refund_cases where id = $1 for update", [refundCaseId], tx);
    if (!rc) throw new DomainError("NOT_FOUND", "Refund case not found.");
    if (rc.state === "CONFIRMED" || rc.state === "REJECTED") throw new DomainError("INVALID_TRANSITION", `This refund case is already ${rc.state.toLowerCase()}.`);
    const order = await lockOrder(tx, rc.order_id);
    if (!order) throw new Error("order missing");
    const received = await one<{ n: string }>("select coalesce(sum(amount_kobo), 0)::text as n from financial_entries where order_id = $1 and entry_type = 'PAYMENT_RECEIVED'", [rc.order_id], tx);
    const refunded = await one<{ n: string }>("select coalesce(sum(amount_kobo), 0)::text as n from financial_entries where order_id = $1 and entry_type = 'REFUND_CONFIRMED'", [rc.order_id], tx);
    if (BigInt(refunded!.n) + amount > BigInt(received!.n)) throw new DomainError("VALIDATION_ERROR", "Confirmed refunds cannot exceed the money received for this order.");
    await q(
      `insert into financial_entries (vendor_id, order_id, entry_type, classification, payment_attempt_id, refund_case_id, amount_kobo, currency, external_ref, dedupe_key, data_mode)
       values ($1, $2, 'REFUND_CONFIRMED', 'REFUND', $3, $4, $5, 'NGN', $6, $7, $8)`,
      [rc.vendor_id, rc.order_id, rc.payment_attempt_id, rc.id, amount.toString(), providerRef.trim(), `refund:${providerRef.trim()}`, order.data_mode],
      tx,
    ).catch((err) => {
      if ((err as { code?: string }).code === "23505") throw new DomainError("VALIDATION_ERROR", "A refund with that provider reference is already recorded.");
      throw err;
    });
    await q("update refund_cases set state = 'CONFIRMED', approved_amount_kobo = $2, provider_ref = $3, evidence_ref = $4, decided_by = $5, updated_at = now() where id = $1", [rc.id, amount.toString(), providerRef.trim(), evidenceRef.trim(), actorId], tx);
    const total = BigInt(refunded!.n) + amount;
    const newState = total >= BigInt(received!.n) ? "FULL" : "PARTIAL";
    await q("update orders set refund_state = $2, version = version + 1, updated_at = now() where id = $1", [rc.order_id, newState], tx);
    await recordStatusEvent(tx, { orderId: rc.order_id, domain: "REFUND", from: order.refund_state, to: newState, actor: { type: "SUPPORT", id: actorId }, reason: `confirmed ${amount} kobo, ref ${providerRef.trim()}` });
    await notify(tx, { recipientId: order.student_id, type: "refund.confirmed", orderId: order.id, title: "Refund confirmed", body: `A refund for order ${order.public_reference} has been confirmed (reference ${providerRef.trim()}).`, link: `/app/orders/${order.id}`, dedupeKey: `notif:${order.id}:refund:${providerRef.trim()}` });
    await audit(tx, { actor: { type: "SUPPORT", id: actorId }, vendorId: rc.vendor_id, action: "refund.confirm", objectType: "refund_case", objectId: rc.id, metadata: { amountKobo: amount.toString(), evidenceRef: evidenceRef.trim() } });
  });
}

export async function rejectRefund(actorId: string, refundCaseId: string, reason: string): Promise<void> {
  await requirePlatformRole(actorId);
  if (reason.trim().length < 3) throw new DomainError("VALIDATION_ERROR", "Give a reason.");
  await withTx(async (tx) => {
    const rc = await one<{ order_id: string; vendor_id: string; state: string }>("select order_id, vendor_id, state from refund_cases where id = $1 for update", [refundCaseId], tx);
    if (!rc) throw new DomainError("NOT_FOUND", "Refund case not found.");
    if (rc.state !== "REQUESTED" && rc.state !== "APPROVED") throw new DomainError("INVALID_TRANSITION", "Only requested refunds can be rejected.");
    await q("update refund_cases set state = 'REJECTED', decided_by = $2, evidence_ref = $3, updated_at = now() where id = $1", [refundCaseId, actorId, reason.trim()], tx);
    const order = await lockOrder(tx, rc.order_id);
    await q("update orders set refund_state = 'REJECTED', version = version + 1, updated_at = now() where id = $1", [rc.order_id], tx);
    await recordStatusEvent(tx, { orderId: rc.order_id, domain: "REFUND", from: order?.refund_state ?? null, to: "REJECTED", actor: { type: "SUPPORT", id: actorId }, reason: reason.trim() });
    await audit(tx, { actor: { type: "SUPPORT", id: actorId }, vendorId: rc.vendor_id, action: "refund.reject", objectType: "refund_case", objectId: refundCaseId });
  });
}

export interface VendorAdminRow {
  id: string;
  slug: string;
  name: string;
  status: string;
  published: boolean;
  isDemo: boolean;
  createdAt: string;
  ownerEmail: string | null;
  hasPaymentAccount: boolean;
}

export async function listVendorsForAdmin(actorId: string): Promise<VendorAdminRow[]> {
  await requirePlatformRole(actorId);
  const rows = await q<{ id: string; slug: string; name: string; status: string; published: boolean; is_demo: boolean; created_at: Date; owner_email: string | null; has_account: boolean }>(
    `select v.id, v.slug, v.name, v.status, v.published, v.is_demo, v.created_at,
            (select u.email from vendor_memberships m join users u on u.id = m.user_id where m.vendor_id = v.id and m.role = 'OWNER' and m.status = 'ACTIVE' limit 1) as owner_email,
            v.payment_account_ref is not null as has_account
       from vendors v order by v.status = 'PENDING' desc, v.created_at desc`,
  );
  return rows.map((r) => ({ id: r.id, slug: r.slug, name: r.name, status: r.status, published: r.published, isDemo: r.is_demo, createdAt: r.created_at.toISOString(), ownerEmail: r.owner_email, hasPaymentAccount: r.has_account }));
}

/** Approves merchant eligibility and records the payment account reference used for verification binding. Not a claim of provider KYC. */
export async function approveVendor(actorId: string, vendorId: string, paymentAccountRef: string): Promise<void> {
  await requirePlatformRole(actorId, ["ADMIN"]);
  const ref = paymentAccountRef.trim();
  if (ref.length < 3 || ref.length > 120) throw new DomainError("VALIDATION_ERROR", "Enter the merchant's payment account reference (3–120 characters).");
  if (config().PAYMENT_MODE === "mock" && !ref.startsWith("mock-")) throw new DomainError("VALIDATION_ERROR", "In mock payment mode the account reference must start with 'mock-' so it cannot be mistaken for a real account.");
  const platformRef = platformAccountRef();
  if (platformRef && ref !== platformRef) throw new DomainError("VALIDATION_ERROR", `Kitchens settle to the platform's Novac account until split settlement is configured; bind them to ${platformRef}.`);
  await withTx(async (tx) => {
    const rows = await q("update vendors set status = 'APPROVED', approved_at = now(), approved_by = $2, payment_account_ref = $3, updated_at = now() where id = $1 and status <> 'SUSPENDED' returning id", [vendorId, actorId, ref], tx);
    if (!rows.length) throw new DomainError("NOT_FOUND", "Vendor not found or suspended.");
    await audit(tx, { actor: { type: "SUPPORT", id: actorId }, vendorId, action: "vendor.approve", objectType: "vendor", objectId: vendorId });
  });
}

export async function suspendVendor(actorId: string, vendorId: string, reason: string): Promise<void> {
  await requirePlatformRole(actorId, ["ADMIN"]);
  await withTx(async (tx) => {
    await q("update vendors set status = 'SUSPENDED', published = false, updated_at = now() where id = $1", [vendorId], tx);
    await audit(tx, { actor: { type: "SUPPORT", id: actorId }, vendorId, action: "vendor.suspend", objectType: "vendor", objectId: vendorId, metadata: { reason: reason.slice(0, 300) } });
  });
}

export interface AuditRow {
  id: string;
  actorType: string;
  actorId: string | null;
  vendorId: string | null;
  action: string;
  objectType: string;
  objectId: string | null;
  metadata: Record<string, unknown>;
  recordedAt: string;
}

export async function listAudit(actorId: string, filter: { vendorId?: string; limit?: number } = {}): Promise<AuditRow[]> {
  await requirePlatformRole(actorId);
  const rows = await q<{ id: string; actor_type: string; actor_id: string | null; vendor_id: string | null; action: string; object_type: string; object_id: string | null; metadata: Record<string, unknown>; recorded_at: Date }>(
    "select id, actor_type, actor_id, vendor_id, action, object_type, object_id, metadata, recorded_at from audit_logs where ($1::uuid is null or vendor_id = $1) order by id desc limit $2",
    [filter.vendorId ?? null, Math.min(filter.limit ?? 100, 500)],
  );
  return rows.map((r) => ({ id: String(r.id), actorType: r.actor_type, actorId: r.actor_id, vendorId: r.vendor_id, action: r.action, objectType: r.object_type, objectId: r.object_id, metadata: r.metadata, recordedAt: r.recorded_at.toISOString() }));
}

export interface RefundCaseDto {
  id: string;
  orderId: string;
  vendorId: string;
  publicReference: string;
  requestedAmountKobo: string;
  approvedAmountKobo: string | null;
  providerRef: string | null;
  evidenceRef: string | null;
  reason: string;
  state: string;
  createdAt: string;
  updatedAt: string;
}

const mapRefund = (r: { id: string; order_id: string; vendor_id: string; public_reference: string; requested_amount_kobo: string; approved_amount_kobo: string | null; provider_ref: string | null; evidence_ref: string | null; reason: string; state: string; created_at: Date; updated_at: Date }): RefundCaseDto => ({
  id: r.id, orderId: r.order_id, vendorId: r.vendor_id, publicReference: r.public_reference, requestedAmountKobo: r.requested_amount_kobo, approvedAmountKobo: r.approved_amount_kobo, providerRef: r.provider_ref, evidenceRef: r.evidence_ref, reason: r.reason, state: r.state, createdAt: r.created_at.toISOString(), updatedAt: r.updated_at.toISOString(),
});

type RefundRow = Parameters<typeof mapRefund>[0];
const REFUND_SELECT = "select r.id, r.order_id, r.vendor_id, o.public_reference, r.requested_amount_kobo, r.approved_amount_kobo, r.provider_ref, r.evidence_ref, r.reason, r.state, r.created_at, r.updated_at from refund_cases r join orders o on o.id = r.order_id";

/** Platform staff: refund cases attached to an order (normally one). */
export async function listRefundCasesForOrder(actorId: string, orderId: string): Promise<RefundCaseDto[]> {
  await requirePlatformRole(actorId);
  return (await q<RefundRow>(`${REFUND_SELECT} where r.order_id = $1 order by r.created_at desc`, [orderId])).map(mapRefund);
}

/** Platform staff: refund queue, undecided first. */
export async function listRefundCasesForAdmin(actorId: string, limit = 100): Promise<RefundCaseDto[]> {
  await requirePlatformRole(actorId);
  return (await q<RefundRow>(`${REFUND_SELECT} order by r.state in ('REQUESTED','APPROVED','PENDING') desc, r.created_at desc limit $1`, [Math.min(limit, 500)])).map(mapRefund);
}
