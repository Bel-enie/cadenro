import { one, q, type Tx } from "@/lib/db";
import type { VendorRole } from "@/lib/auth";

/** Durable in-app notifications with dedupe keys (TRD §12). Written inside domain transactions or by the outbox worker. */

export interface NotificationInput {
  recipientId: string;
  type: string;
  orderId?: string | null;
  title: string;
  body: string;
  link?: string | null;
  dedupeKey: string;
}

export async function notify(tx: Tx, n: NotificationInput): Promise<boolean> {
  const row = await one<{ id: string }>(
    `insert into notifications (recipient_id, type, order_id, title, body, link, dedupe_key)
     values ($1, $2, $3, $4, $5, $6, $7) on conflict (dedupe_key) do nothing returning id`,
    [n.recipientId, n.type, n.orderId ?? null, n.title, n.body, n.link ?? null, n.dedupeKey],
    tx,
  );
  return !!row;
}

export async function notifyVendorRoles(tx: Tx, vendorId: string, roles: readonly VendorRole[], n: Omit<NotificationInput, "recipientId" | "dedupeKey"> & { dedupePrefix: string }): Promise<number> {
  const members = await q<{ user_id: string }>(
    "select user_id from vendor_memberships where vendor_id = $1 and status = 'ACTIVE' and role = any($2::text[])",
    [vendorId, roles],
    tx,
  );
  let sent = 0;
  for (const m of members) if (await notify(tx, { ...n, recipientId: m.user_id, dedupeKey: `${n.dedupePrefix}:${m.user_id}` })) sent++;
  return sent;
}

export interface NotificationDto {
  id: string;
  type: string;
  orderId: string | null;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export async function listNotifications(userId: string, limit = 50): Promise<NotificationDto[]> {
  const rows = await q<{ id: string; type: string; order_id: string | null; title: string; body: string; link: string | null; read_at: Date | null; created_at: Date }>(
    "select id, type, order_id, title, body, link, read_at, created_at from notifications where recipient_id = $1 order by created_at desc limit $2",
    [userId, Math.min(limit, 100)],
  );
  return rows.map((r) => ({ id: r.id, type: r.type, orderId: r.order_id, title: r.title, body: r.body, link: r.link, readAt: r.read_at?.toISOString() ?? null, createdAt: r.created_at.toISOString() }));
}

export async function unreadCount(userId: string): Promise<number> {
  const row = await one<{ n: string }>("select count(*)::text as n from notifications where recipient_id = $1 and read_at is null", [userId]);
  return Number(row?.n ?? 0);
}

export async function markRead(userId: string, notificationId: string | "all"): Promise<void> {
  if (notificationId === "all") await q("update notifications set read_at = now() where recipient_id = $1 and read_at is null", [userId]);
  else await q("update notifications set read_at = now() where recipient_id = $1 and id = $2 and read_at is null", [userId, notificationId]);
}

/** Kitchen-workspace notifications only (types `vendor.*`), so a staff member's own student updates stay out of the bell. */
export async function listVendorNotifications(userId: string, limit = 8): Promise<{ items: NotificationDto[]; unread: number }> {
  const [rows, count] = await Promise.all([
    q<{ id: string; type: string; order_id: string | null; title: string; body: string; link: string | null; read_at: Date | null; created_at: Date }>(
      "select id, type, order_id, title, body, link, read_at, created_at from notifications where recipient_id = $1 and type like 'vendor.%' order by created_at desc limit $2",
      [userId, Math.min(limit, 50)],
    ),
    one<{ n: string }>("select count(*)::text as n from notifications where recipient_id = $1 and type like 'vendor.%' and read_at is null", [userId]),
  ]);
  return {
    items: rows.map((r) => ({ id: r.id, type: r.type, orderId: r.order_id, title: r.title, body: r.body, link: r.link, readAt: r.read_at?.toISOString() ?? null, createdAt: r.created_at.toISOString() })),
    unread: Number(count?.n ?? 0),
  };
}

export async function markVendorNotificationsRead(userId: string): Promise<void> {
  await q("update notifications set read_at = now() where recipient_id = $1 and type like 'vendor.%' and read_at is null", [userId]);
}
