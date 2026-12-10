import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { Button, EmptyState, PageHeader, TimeWAT } from "@/components/ui";
import { requireContext } from "@/lib/session";
import { listNotifications, markRead } from "@/modules/notifications";

export const metadata: Metadata = { title: "Alerts" };

async function markAllRead() {
  "use server";
  const ctx = await requireContext("/app/notifications");
  await markRead(ctx.user.id, "all");
  revalidatePath("/app/notifications");
  revalidatePath("/app");
}

async function markOneRead(formData: FormData) {
  "use server";
  const ctx = await requireContext("/app/notifications");
  const id = String(formData.get("id") ?? "");
  if (id) await markRead(ctx.user.id, id);
  revalidatePath("/app/notifications");
  revalidatePath("/app");
}

export default async function NotificationsPage() {
  const ctx = await requireContext("/app/notifications");
  const items = await listNotifications(ctx.user.id);
  const unread = items.filter((n) => !n.readAt).length;
  return (
    <div>
      <PageHeader
        title="Alerts"
        lead="Payment confirmations, ready-for-pickup notices and case updates. Stored durably, so nothing is lost if you were offline."
        actions={
          unread > 0 ? (
            <form action={markAllRead}>
              <Button type="submit" variant="secondary" size="sm">
                Mark all read
              </Button>
            </form>
          ) : undefined
        }
      />
      {items.length === 0 ? (
        <EmptyState title="No alerts yet" body="You will be notified here when a payment is confirmed and when your order is ready." />
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-surface">
          {items.map((n) => (
            <li key={n.id} className={`flex flex-wrap items-start justify-between gap-3 px-4 py-3 ${n.readAt ? "" : "bg-primary-soft/40"}`}>
              <div className="min-w-0">
                <p className="font-medium">
                  {!n.readAt && <span className="mr-2 inline-block size-2 rounded-full bg-primary" aria-label="Unread" />}
                  {n.title}
                </p>
                <p className="mt-0.5 text-sm text-muted">{n.body}</p>
                <p className="mt-1 text-xs text-muted">
                  <TimeWAT iso={n.createdAt} withDate />
                </p>
              </div>
              <div className="flex items-center gap-2">
                {n.link && (
                  <Link href={n.link} className="text-sm text-primary underline">
                    Open
                  </Link>
                )}
                {!n.readAt && (
                  <form action={markOneRead}>
                    <input type="hidden" name="id" value={n.id} />
                    <button type="submit" className="text-sm text-muted underline">
                      Mark read
                    </button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
