import type { Metadata } from "next";
import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { Flash } from "@/components/flash";
import { VendorOrderActions } from "@/components/vendor/order-actions";
import { EmptyState, Money, Notice, PageHeader, StateBadge, Table, tdClass, thClass, WindowWAT } from "@/components/ui";
import { formatDateWAT } from "@/lib/time";
import { serviceDateFor, vendorPage } from "@/lib/vendor-page";
import { listVendorOrders, type VendorQueueFilter } from "@/modules/orders";

export const metadata: Metadata = { title: "Orders" };

const FILTERS: Array<{ key: VendorQueueFilter; label: string }> = [
  { key: "paid_open", label: "Paid, open" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "collected", label: "Collected" },
  { key: "holds", label: "Unpaid holds" },
  { key: "problems", label: "Problems" },
  { key: "all", label: "All" },
];

export default async function VendorOrdersPage({ searchParams }: { searchParams: Promise<{ date?: string; filter?: string; ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const { m } = await vendorPage("/vendor/orders");
  const { date, fellBack } = await serviceDateFor(m.vendorId, sp.date);
  const filter = (FILTERS.find((f) => f.key === sp.filter)?.key ?? "paid_open") as VendorQueueFilter;
  const orders = await listVendorOrders(m.vendorId, date, filter);
  const back = `/vendor/orders?date=${date}&filter=${filter}`;
  return (
    <div>
      <PageHeader
        title="Orders"
        lead="Paid commitments are what the kitchen owes. Unpaid holds are estimates and are shown separately."
        actions={
          <form className="flex items-center gap-2" action="/vendor/orders">
            <input type="hidden" name="filter" value={filter} />
            <input type="date" name="date" aria-label="Service date" defaultValue={date} className="h-9 rounded-control border border-border bg-surface px-2 text-sm" />
            <button type="submit" className="h-9 rounded-control border border-border bg-surface px-3 text-sm hover:bg-surface-2">
              Go
            </button>
          </form>
        }
      />
      <Flash ok={sp.ok} error={sp.error} />
      <AutoRefresh seconds={20} />
      {fellBack && (
        <Notice tone="info" className="mb-4" title="No service day today">
          Showing the next scheduled service day, {formatDateWAT(date)}. Pick another date above to look elsewhere.
        </Notice>
      )}
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter">
        {FILTERS.map((f) => (
          <Link key={f.key} role="tab" aria-selected={filter === f.key} href={`/vendor/orders?date=${date}&filter=${f.key}`} className={`rounded-full px-3 py-1.5 text-sm ${filter === f.key ? "bg-primary text-white" : "border border-border bg-surface hover:bg-surface-2"}`}>
            {f.label}
          </Link>
        ))}
      </div>
      {orders.length === 0 ? (
        <EmptyState title="No orders in this view" body={`Nothing matches "${FILTERS.find((f) => f.key === filter)?.label}" on ${date}.`} />
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={thClass}>Reference</th>
              <th className={thClass}>Window</th>
              <th className={thClass}>Items</th>
              <th className={thClass}>Total</th>
              <th className={thClass}>State</th>
              <th className={thClass}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td className={tdClass}>
                  <Link href={`/vendor/orders/${o.id}`} className="font-mono text-xs hover:underline">
                    {o.publicReference}
                  </Link>
                  <p className="text-xs text-muted">{o.customerLabel}</p>
                </td>
                <td className={tdClass}>
                  <WindowWAT start={o.promisedStart} end={o.promisedEnd} />
                </td>
                <td className={tdClass}>
                  {o.items.map((i) => (
                    <p key={i.id}>
                      {i.quantity} × {i.name}
                    </p>
                  ))}
                </td>
                <td className={tdClass}>
                  <Money kobo={o.totalKobo} />
                </td>
                <td className={tdClass}>
                  <StateBadge display={o.display} />
                </td>
                <td className={tdClass}>
                  <VendorOrderActions order={o} vendorId={m.vendorId} role={m.role} back={back} compact />
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
