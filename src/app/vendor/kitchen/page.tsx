import type { Metadata } from "next";
import Link from "next/link";
import { ArrivalWatcher } from "@/components/arrival-watcher";
import { AutoRefresh } from "@/components/auto-refresh";
import { Flash } from "@/components/flash";
import { VendorOrderActions } from "@/components/vendor/order-actions";
import { Badge, Notice, PageHeader, TimeWAT } from "@/components/ui";
import { KITCHEN } from "@/lib/auth";
import { formatDateWAT } from "@/lib/time";
import { serviceDateFor, vendorPage } from "@/lib/vendor-page";
import { listVendorOrders, type OrderDto } from "@/modules/orders";

export const metadata: Metadata = { title: "Kitchen board" };

export default async function KitchenBoardPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; ok?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const { m } = await vendorPage("/vendor/kitchen", KITCHEN);
  const { date, fellBack } = await serviceDateFor(m.vendorId, sp.date);
  const orders = await listVendorOrders(m.vendorId, date, "paid_open");
  const columns: Array<{
    key: string;
    title: string;
    hint: string;
    items: OrderDto[];
  }> = [
    {
      key: "NOT_STARTED",
      title: "Paid, to start",
      hint: "Verified payment and reserved capacity. Sorted by pickup time.",
      items: orders.filter((o) => o.fulfillmentState === "NOT_STARTED"),
    },
    {
      key: "PREPARING",
      title: "Preparing",
      hint: "Work in progress; the planner treats these as started batches.",
      items: orders.filter((o) => o.fulfillmentState === "PREPARING"),
    },
    {
      key: "READY",
      title: "Ready for pickup",
      hint: "Student notified; pickup code issued.",
      items: orders.filter((o) => o.fulfillmentState === "READY"),
    },
  ];
  const back = `/vendor/kitchen?date=${date}`;
  return (
    <div>
      <PageHeader
        title="Kitchen board"
        lead={
          <>
            Only paid, allocated orders appear here. Unpaid holds are visible
            under{" "}
            <Link
              href={`/vendor/orders?date=${date}&filter=holds`}
              className="underline"
            >
              Orders
            </Link>
            . Refreshes every 15 seconds, and waits while you are using the
            board.
          </>
        }
        actions={
          <form className="flex items-center gap-2" action="/vendor/kitchen">
            <input
              type="date"
              name="date"
              aria-label="Service date"
              defaultValue={date}
              className="h-9 rounded-control border border-border bg-surface px-2 text-sm"
            />
            <button
              type="submit"
              className="h-9 rounded-control border border-border bg-surface px-3 text-sm hover:bg-surface-2"
            >
              Go
            </button>
          </form>
        }
      />
      <Flash ok={sp.ok} error={sp.error} />
      <AutoRefresh seconds={15} />
      {fellBack && (
        <Notice tone="info" className="mb-4" title="No service day today">
          Showing the next scheduled service day, {formatDateWAT(date)}. Pick
          another date above to look elsewhere.
        </Notice>
      )}
      <ArrivalWatcher>
        <div className="grid gap-4 lg:grid-cols-3">
          {columns.map((col) => (
            <section
              key={col.key}
              aria-labelledby={`col-${col.key}`}
              className="rounded-card border border-border bg-surface-2/50 p-3"
            >
              <div className="flex items-center justify-between px-1">
                <h2 id={`col-${col.key}`} className="font-semibold">
                  {col.title}
                </h2>
                <Badge>
                  {(() => {
                    const n = col.items.reduce(
                      (t, o) => t + o.items.reduce((k, i) => k + i.quantity, 0),
                      0,
                    );
                    return `${n} ${n === 1 ? "portion" : "portions"}`;
                  })()}
                </Badge>
              </div>
              <p className="px-1 text-xs text-muted">{col.hint}</p>
              <ul className="mt-3 space-y-3">
                {col.items.length === 0 && (
                  <li className="rounded-control border border-dashed border-border px-3 py-6 text-center text-sm text-muted">
                    Empty
                  </li>
                )}
                {col.items.map((o) => (
                  <li
                    key={o.id}
                    data-arrival-key={`${o.id}:${o.fulfillmentState}`}
                    data-arrival-order={o.id}
                    className="rounded-card border border-border bg-surface p-4 shadow-card"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/vendor/orders/${o.id}`}
                        className="font-mono text-xs hover:underline"
                      >
                        {o.publicReference}
                      </Link>
                      <span className="text-sm font-medium tabular">
                        <TimeWAT iso={o.promisedStart} />
                      </span>
                    </div>
                    <ul className="mt-2 text-sm">
                      {o.items.map((i) => (
                        <li key={i.id}>
                          <span className="font-semibold">{i.quantity}×</span>{" "}
                          {i.name}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-1 text-xs text-muted">
                      {o.customerLabel}
                      {o.kind === "EVENT" && (
                        <Badge tone="warning" className="ml-2">
                          Event booking
                        </Badge>
                      )}
                    </p>
                    <div className="mt-3">
                      <VendorOrderActions
                        order={o}
                        vendorId={m.vendorId}
                        role={m.role}
                        back={back}
                        compact
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </ArrivalWatcher>
    </div>
  );
}
