import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChefHat,
  Clock3,
  Flame,
} from "lucide-react";
import { ArrivalWatcher } from "@/components/arrival-watcher";
import { AutoRefresh } from "@/components/auto-refresh";
import { Flash } from "@/components/flash";
import {
  Badge,
  buttonClass,
  Card,
  DemoLabel,
  Money,
  Notice,
  TimeWAT,
  WindowWAT,
} from "@/components/ui";
import { config } from "@/lib/config";
import { formatDateWAT, requestTime } from "@/lib/time";
import { serviceDateFor, vendorPage } from "@/lib/vendor-page";
import { vendorOverview } from "@/modules/analytics";
import { getVendorAdmin } from "@/modules/catalog";
import { getPlan } from "@/modules/planning";

export const metadata: Metadata = { title: "Kitchen overview" };

/**
 * Kitchen overview, ordered by what staff need first: what needs attention, what to cook next, how service is
 * going; money and capacity detail come last so a phone shows the next action before a stack of figures.
 */
export default async function VendorOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{
    date?: string;
    ok?: string;
    error?: string;
    welcome?: string;
  }>;
}) {
  const sp = await searchParams;
  const { m } = await vendorPage("/vendor");
  const { date, fellBack } = await serviceDateFor(m.vendorId, sp.date);
  const [vendor, overview] = await Promise.all([
    getVendorAdmin(m.vendorId),
    vendorOverview(m.vendorId, date, config().DATA_MODE),
  ]);
  const day = vendor?.days.find((d) => d.localDate === date);
  const planView = day
    ? await getPlan(m.vendorId, day.id).catch(() => null)
    : null;
  const plan = planView?.plan ?? null;
  const now = requestTime();
  const nextBatch =
    plan?.batches.find((b) => b.status === "PLANNED" && b.endAt >= now) ??
    plan?.batches.find((b) => b.status === "PLANNED") ??
    null;
  const cooking = plan?.batches.filter((b) => b.status === "STARTED") ?? [];
  const plannerHref = day ? `/vendor/planner?day=${day.id}` : "/vendor/planner";

  const attention: Array<{
    key: string;
    tone: "warning" | "danger";
    title: string;
    body: string;
    href: string;
    cta: string;
  }> = [];
  if (vendor && vendor.status !== "APPROVED")
    attention.push({
      key: "approval",
      tone: "warning",
      title: "Awaiting approval",
      body: "Students cannot order until an administrator approves this kitchen and links a payment account.",
      href: "/vendor/settings",
      cta: "Settings",
    });
  if (vendor?.salesPaused)
    attention.push({
      key: "paused",
      tone: "warning",
      title: "Sales are paused",
      body: "Students cannot place new orders until you resume sales.",
      href: "/vendor/settings",
      cta: "Resume",
    });
  if (plan && plan.summary.atRiskPortions > 0)
    attention.push({
      key: "risk",
      tone: "danger",
      title: `${plan.summary.atRiskPortions} paid portion${plan.summary.atRiskPortions === 1 ? "" : "s"} at risk`,
      body: "The plan cannot cook everything by its deadline with the station time set. Add station time or contact the students.",
      href: plannerHref,
      cta: "Open planner",
    });
  if (overview.openCases > 0)
    attention.push({
      key: "cases",
      tone: "warning",
      title: `${overview.openCases} open case${overview.openCases === 1 ? "" : "s"}`,
      body: "A payment or order needs a decision.",
      href: "/vendor/transactions#cases",
      cta: "Review",
    });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            {formatDateWAT(date)}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Today at {m.vendorName}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
            {vendor?.isDemo && <DemoLabel>Sample kitchen</DemoLabel>}
            <Badge tone={vendor?.published ? "success" : "neutral"}>
              {vendor?.published ? "Taking orders" : "Not published"}
            </Badge>
          </p>
        </div>
        <form className="flex items-center gap-2" action="/vendor">
          <label htmlFor="date" className="text-sm text-muted">
            Service date
          </label>
          <input
            id="date"
            type="date"
            name="date"
            defaultValue={date}
            className="h-9 rounded-control border border-border bg-surface px-2 text-sm"
          />
          <button type="submit" className={buttonClass("secondary", "sm")}>
            Go
          </button>
        </form>
      </header>
      <Flash
        ok={
          sp.welcome
            ? "Your vendor request was submitted. An administrator will review it and link a payment account before you can publish."
            : sp.ok
        }
        error={sp.error}
      />
      <AutoRefresh seconds={30} />
      {fellBack && (
        <Notice tone="info" title="No service day today">
          Showing the next scheduled service day, {formatDateWAT(date)}.
        </Notice>
      )}

      {/* 1. What needs attention */}
      <section aria-labelledby="attention-h">
        <h2 id="attention-h" className="sr-only">
          Needs attention
        </h2>
        {attention.length === 0 ? (
          <p className="flex items-center gap-2 rounded-card border border-success/20 bg-success-bg px-4 py-3 text-sm text-success">
            <CheckCircle2 aria-hidden className="size-4" /> Nothing needs
            attention right now.
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {attention.map((a) => (
              <li
                key={a.key}
                role={a.tone === "danger" ? "alert" : undefined}
                className={`flex items-start gap-3 rounded-card border p-4 ${a.tone === "danger" ? "border-danger/25 bg-danger-bg" : "border-warning/30 bg-warning-bg"}`}
              >
                <AlertTriangle
                  aria-hidden
                  className={`mt-0.5 size-5 shrink-0 ${a.tone === "danger" ? "text-danger" : "text-warning"}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">{a.title}</p>
                  <p className="mt-0.5 text-sm text-muted">{a.body}</p>
                </div>
                <Link
                  href={a.href}
                  className={buttonClass("secondary", "sm", "shrink-0")}
                >
                  {a.cta}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2. What the kitchen should do next */}
      <section
        aria-labelledby="next-h"
        className="grid gap-4 lg:grid-cols-[1.4fr_1fr]"
      >
        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="next-h" className="flex items-center gap-2 font-semibold">
              <Flame aria-hidden className="size-4 text-primary" /> Next to cook
            </h2>
            <Link
              href={plannerHref}
              className="text-sm text-primary underline-offset-4 hover:underline"
            >
              Full plan
            </Link>
          </div>
          {nextBatch ? (
            <div className="mt-3 animate-enter-fast">
              <p className="text-xl font-semibold">
                {nextBatch.quantity} × {nextBatch.itemName}
              </p>
              <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-muted">Start</dt>
                  <dd className="font-semibold tabular">
                    <TimeWAT iso={new Date(nextBatch.startAt)} />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Ready by</dt>
                  <dd className="font-semibold tabular">
                    <TimeWAT iso={new Date(nextBatch.deadline)} />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Station</dt>
                  <dd className="truncate font-semibold">
                    {nextBatch.stationName}
                  </dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/vendor/kitchen?date=${date}`}
                  className={buttonClass("primary", "sm")}
                >
                  <ChefHat aria-hidden className="size-4" /> Open kitchen board
                </Link>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted">
              {plan
                ? cooking.length
                  ? "Everything planned is already cooking."
                  : "No batches to start: no paid orders are waiting."
                : "No service day on this date."}
            </p>
          )}
          {cooking.length > 0 && (
            <p className="mt-4 flex items-center gap-2 border-t border-border pt-3 text-sm text-muted">
              <Clock3 aria-hidden className="size-4" /> Cooking now:{" "}
              {cooking.map((b) => `${b.quantity} × ${b.itemName}`).join(", ")}
            </p>
          )}
        </Card>

        {/* 3. How service is going */}
        <Card className="p-5">
          <h2 className="font-semibold">Service</h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-muted">Paid, to cook</dt>
              <dd className="text-2xl font-semibold tabular">
                {overview.paidOpen.portions}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Preparing · Ready</dt>
              <dd className="text-2xl font-semibold tabular">
                {overview.preparing} · {overview.ready}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Collected</dt>
              <dd className="text-2xl font-semibold tabular">
                {overview.collectedToday}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Unpaid holds</dt>
              <dd className="text-2xl font-semibold tabular text-muted">
                {overview.liveHolds.portions}
              </dd>
              <dd className="text-[11px] text-faint">Estimates, not paid</dd>
            </div>
          </dl>
        </Card>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-semibold">Next pickups</h2>
          <p className="text-xs text-muted">Paid orders by pickup time.</p>
          {overview.nextDeadlines.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              No paid orders waiting for this date.
            </p>
          ) : (
            <ArrivalWatcher>
              <ul className="mt-3 divide-y divide-border text-sm">
                {overview.nextDeadlines.map((d) => (
                  <li
                    key={d.orderId}
                    data-arrival-key={`${d.orderId}:${d.fulfillmentState}`}
                    data-arrival-order={d.orderId}
                    className="-mx-2 flex items-center justify-between gap-3 rounded-control px-2 py-2"
                  >
                    <div>
                      <Link
                        href={`/vendor/orders/${d.orderId}`}
                        className="font-mono text-xs hover:underline"
                      >
                        {d.publicReference}
                      </Link>
                      <p className="text-muted">
                        {d.portions} portion{d.portions === 1 ? "" : "s"} ·{" "}
                        {d.fulfillmentState.replace(/_/g, " ").toLowerCase()}
                      </p>
                    </div>
                    <span className="font-medium tabular">
                      <TimeWAT iso={d.promisedStart} />
                    </span>
                  </li>
                ))}
              </ul>
            </ArrivalWatcher>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold">Pickup window fill</h2>
          <p className="text-xs text-muted">
            <span className="mr-1 inline-block size-2 rounded-full bg-primary align-middle" />{" "}
            paid{" "}
            <span className="ml-2 mr-1 inline-block size-2 rounded-full bg-accent-dark/70 align-middle" />{" "}
            held, unpaid
          </p>
          {overview.slotFill.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No windows on this date.</p>
          ) : (
            <ul className="mt-3 space-y-2.5 text-sm">
              {overview.slotFill.map((s) => {
                const a = s.totalUnits
                  ? Math.min(1, s.allocatedUnits / s.totalUnits)
                  : 0;
                const h = s.totalUnits
                  ? Math.min(1 - a, s.heldUnits / s.totalUnits)
                  : 0;
                return (
                  <li key={s.slotId}>
                    <div className="flex justify-between gap-2">
                      <WindowWAT start={s.startAt} end={s.endAt} />
                      <span className="tabular text-muted">
                        {s.allocatedUnits} + {s.heldUnits} / {s.totalUnits}
                      </span>
                    </div>
                    <div
                      className="relative mt-1 h-2 overflow-hidden rounded-full bg-surface-2"
                      aria-hidden
                    >
                      <div
                        className="absolute inset-y-0 left-0 w-full origin-left bg-primary transition-transform duration-500 ease-out-soft"
                        style={{ transform: `scaleX(${a})` }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 w-full origin-left bg-accent-dark/70 transition-transform duration-500 ease-out-soft"
                        style={{
                          transform: `translateX(${a * 100}%) scaleX(${h})`,
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* Money and longer-range figures, kept out of the way of service */}
      <section
        aria-labelledby="money-h"
        className="rounded-card border border-border bg-surface p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="money-h" className="font-semibold">
            Money
          </h2>
          <Link
            href="/vendor/transactions"
            className="inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
          >
            Transactions <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        </div>
        <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted">Verified received today</dt>
            <dd className="text-lg font-semibold tabular">
              <Money kobo={overview.verifiedGrossTodayKobo} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Paid orders open</dt>
            <dd className="text-lg font-semibold tabular">
              <Money kobo={overview.paidOpen.amountKobo} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">All-time verified</dt>
            <dd className="text-lg font-semibold tabular">
              <Money kobo={overview.verifiedGrossAllKobo} />
            </dd>
            <dd className="text-xs text-muted">
              Refunds confirmed:{" "}
              <Money kobo={overview.refundsConfirmedAllKobo} />
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
