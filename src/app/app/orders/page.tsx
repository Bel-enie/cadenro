import type { Metadata } from "next";
import Link from "next/link";
import { Button, DateWAT, EmptyState, Money, PageHeader, StateBadge, WindowWAT } from "@/components/ui";
import { requireContext } from "@/lib/session";
import { listStudentOrders } from "@/modules/orders";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ scope?: string }> }) {
  const { scope } = await searchParams;
  const ctx = await requireContext("/app/orders");
  const s = scope === "past" ? "past" : "active";
  const orders = await listStudentOrders(ctx.user.id, s);
  return (
    <div>
      <PageHeader
        title="Orders"
        lead="Every reservation and payment, with its current state and full history."
        actions={
          <Button href="/app/events" variant="secondary" size="sm">
            Events & catering
          </Button>
        }
      />
      <div className="mb-4 flex gap-2" role="tablist" aria-label="Order scope">
        {(["active", "past"] as const).map((k) => (
          <Link key={k} role="tab" aria-selected={s === k} href={`/app/orders?scope=${k}`} className={`rounded-full px-4 py-1.5 text-sm ${s === k ? "bg-primary text-white" : "border border-border bg-surface hover:bg-surface-2"}`}>
            {k === "active" ? "Active" : "Past"}
          </Link>
        ))}
      </div>
      {orders.length === 0 ? (
        <EmptyState title={s === "active" ? "No active orders" : "No past orders yet"} body={s === "active" ? "Reserve a meal from the marketplace to see it here." : "Collected, cancelled and expired orders appear here."} action={s === "active" ? <Button href="/app/marketplace">Find a meal</Button> : undefined} />
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-surface">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/app/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-surface-2">
                <div>
                  <p className="font-medium">{o.vendor.name}</p>
                  <p className="text-muted">
                    <DateWAT iso={o.promisedStart} />, <WindowWAT start={o.promisedStart} end={o.promisedEnd} /> · {(() => { const n = o.items.reduce((t, i) => t + i.quantity, 0); return `${n} ${n === 1 ? "portion" : "portions"}`; })()} · <Money kobo={o.totalKobo} />
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-muted">{o.publicReference}</span>
                  <StateBadge display={o.display} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
