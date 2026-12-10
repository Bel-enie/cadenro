import type { Metadata } from "next";
import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { Flash } from "@/components/flash";
import { Badge, Card, DemoLabel, Money, Notice, PageHeader, Stat, TimeWAT, WindowWAT } from "@/components/ui";
import { config } from "@/lib/config";
import { formatDateWAT } from "@/lib/time";
import { serviceDateFor, vendorPage } from "@/lib/vendor-page";
import { vendorOverview } from "@/modules/analytics";
import { getVendorAdmin } from "@/modules/catalog";
import { getPlan } from "@/modules/planning";

export const metadata: Metadata = { title: "Vendor overview" };

export default async function VendorOverviewPage({ searchParams }: { searchParams: Promise<{ date?: string; ok?: string; error?: string; welcome?: string }> }) {
  const sp = await searchParams;
  const { m } = await vendorPage("/vendor");
  const { date, fellBack } = await serviceDateFor(m.vendorId, sp.date);
  const [vendor, overview] = await Promise.all([getVendorAdmin(m.vendorId), vendorOverview(m.vendorId, date, config().DATA_MODE)]);
  const day = vendor?.days.find((d) => d.localDate === date);
  const planView = day ? await getPlan(m.vendorId, day.id).catch(() => null) : null;

  return (
    <div>
      <PageHeader
        eyebrow="Vendor workspace"
        title={m.vendorName}
        lead={
          <span className="flex flex-wrap items-center gap-2">
            {vendor?.isDemo && <DemoLabel>Sample kitchen</DemoLabel>}
            <Badge tone={vendor?.status === "APPROVED" ? "success" : "warning"}>{vendor?.status === "APPROVED" ? "Approved merchant" : `Status: ${vendor?.status.toLowerCase() ?? "unknown"}`}</Badge>
            <Badge tone={vendor?.published ? "success" : "neutral"}>{vendor?.published ? "Published" : "Not published"}</Badge>
            {vendor?.salesPaused && <Badge tone="warning">Sales paused</Badge>}
          </span>
        }
        actions={
          <form className="flex items-center gap-2" action="/vendor">
            <label htmlFor="date" className="text-sm text-muted">
              Service date
            </label>
            <input id="date" type="date" name="date" defaultValue={date} className="h-9 rounded-control border border-border bg-surface px-2 text-sm" />
            <button type="submit" className="h-9 rounded-control border border-border bg-surface px-3 text-sm hover:bg-surface-2">
              Go
            </button>
          </form>
        }
      />
      <Flash ok={sp.welcome ? "Your vendor request was submitted. An administrator will review it and link a payment account before you can publish." : sp.ok} error={sp.error} />
      {vendor?.status !== "APPROVED" && <Notice tone="warning" className="mb-4" title="Awaiting approval">Students cannot see or order from this vendor until an administrator approves it and links a payment account. You can set up the menu, windows and staff in the meantime.</Notice>}
      <AutoRefresh seconds={30} />
      {fellBack && (
        <Notice tone="info" className="mb-4" title="No service day today">
          Showing the next scheduled service day, {formatDateWAT(date)}. Pick another date above to look elsewhere.
        </Notice>
      )}

      <section aria-label="Key figures" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Paid portions (open)" value={overview.paidOpen.portions} hint={`${overview.paidOpen.orders} order(s), verified payments only`} tone="success" />
        <Stat label="Unpaid holds (live)" value={overview.liveHolds.portions} hint="Estimates; expire in 10 min without payment" />
        <Stat label="Preparing / Ready" value={`${overview.preparing} / ${overview.ready}`} />
        <Stat label="Collected today" value={overview.collectedToday} />
        <Stat label="Verified received today" value={<Money kobo={overview.verifiedGrossTodayKobo} />} hint="Gross, from the ledger" />
        <Stat label="Open cases" value={overview.openCases} tone={overview.openCases ? "warning" : undefined} hint={overview.openCases ? <Link href="/vendor/transactions#cases" className="underline">Review</Link> : "Nothing needs attention"} />
        <Stat label="All-time verified" value={<Money kobo={overview.verifiedGrossAllKobo} />} hint={<>Refunds confirmed: <Money kobo={overview.refundsConfirmedAllKobo} /></>} />
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Production plan</p>
          {planView ? (
            <>
              <p className={`mt-1 text-2xl font-semibold tabular ${planView.plan.summary.feasible ? "" : "text-warning"}`}>{planView.plan.summary.feasible ? "Feasible" : `${planView.plan.summary.atRiskPortions} at risk`}</p>
              <p className="mt-1 text-xs text-muted">
                {planView.plan.batches.length} batch(es) · approval {planView.approval.status.toLowerCase()} ·{" "}
                <Link href={`/vendor/planner?day=${day!.id}`} className="underline">
                  Open planner
                </Link>
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm text-muted">No service day on this date.</p>
          )}
        </Card>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-semibold">Next deadlines</h2>
          <p className="text-xs text-muted">Paid orders by promised pickup start.</p>
          {overview.nextDeadlines.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No paid orders waiting for this date.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border text-sm">
              {overview.nextDeadlines.map((d) => (
                <li key={d.orderId} className="flex items-center justify-between gap-3 py-2">
                  <div>
                    <Link href={`/vendor/orders/${d.orderId}`} className="font-mono text-xs hover:underline">
                      {d.publicReference}
                    </Link>
                    <p className="text-muted">
                      {d.portions} portion(s) · {d.fulfillmentState.replace(/_/g, " ").toLowerCase()}
                    </p>
                  </div>
                  <TimeWAT iso={d.promisedStart} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold">Pickup window fill</h2>
          <p className="text-xs text-muted">Allocated (paid) and held (unpaid) units against capacity.</p>
          {overview.slotFill.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No windows on this date.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {overview.slotFill.map((s) => {
                const pctA = s.totalUnits ? (s.allocatedUnits / s.totalUnits) * 100 : 0;
                const pctH = s.totalUnits ? (s.heldUnits / s.totalUnits) * 100 : 0;
                return (
                  <li key={s.slotId}>
                    <div className="flex justify-between">
                      <WindowWAT start={s.startAt} end={s.endAt} />
                      <span className="tabular text-muted">
                        {s.allocatedUnits} paid + {s.heldUnits} held / {s.totalUnits}
                      </span>
                    </div>
                    <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                      <div className="bg-primary" style={{ width: `${pctA}%` }} />
                      <div className="bg-accent-dark/70" style={{ width: `${pctH}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
