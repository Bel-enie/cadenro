import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { resetDb } from "./fixtures";

/** The kitchen workspace bell: only `vendor.*` notifications, and "mark all read" leaves student updates alone. */
const { q, withTx, closePool } = await import("@/lib/db");
const { registerUser } = await import("@/lib/auth");
const {
  notify,
  listVendorNotifications,
  markVendorNotificationsRead,
  unreadCount,
} = await import("@/modules/notifications");

beforeEach(resetDb);
afterAll(closePool);

describe("vendor notifications", () => {
  it("lists and clears kitchen notifications without touching the same person's student updates", async () => {
    const user = await registerUser({
      email: "staff@example.com",
      password: "a-long-password-1",
      displayName: "Staff Member",
    });
    const id = user;
    await withTx(async (tx) => {
      await notify(tx, {
        recipientId: id,
        type: "vendor.order_paid",
        title: "New paid order",
        body: "b",
        dedupeKey: "k1",
      });
      await notify(tx, {
        recipientId: id,
        type: "vendor.paid_unallocated",
        title: "No slot",
        body: "b",
        dedupeKey: "k2",
      });
      await notify(tx, {
        recipientId: id,
        type: "order.ready",
        title: "Your food is ready",
        body: "b",
        dedupeKey: "k3",
      });
    });
    const before = await listVendorNotifications(id, 8);
    expect(before.unread).toBe(2);
    expect(before.items.map((n) => n.type).sort()).toEqual([
      "vendor.order_paid",
      "vendor.paid_unallocated",
    ]);

    await markVendorNotificationsRead(id);
    const after = await listVendorNotifications(id, 8);
    expect(after.unread).toBe(0);
    expect(after.items.every((n) => n.readAt !== null)).toBe(true);
    // The student-side notification is still unread.
    expect(await unreadCount(id)).toBe(1);
    const other = await q<{ read_at: Date | null }>(
      "select read_at from notifications where type = 'order.ready'",
    );
    expect(other[0]!.read_at).toBeNull();
  });
});
