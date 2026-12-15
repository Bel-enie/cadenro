import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChefHat,
  CircleCheckBig,
  ClipboardList,
  Clock3,
  ConciergeBell,
  Flame,
  Hourglass,
} from "lucide-react";
import { ArrivalWatcher } from "@/components/arrival-watcher";
import { AutoRefresh } from "@/components/auto-refresh";
import { Flash } from "@/components/flash";
import { DishArt } from "@/components/food-art";
import { FoodPhotoCircle } from "@/components/food-photo";
import { foodPhotoFor } from "@/lib/food-photos";
import { Kpi, KPI_TONES } from "@/components/vendor/kpi";
import {
  Badge,
  buttonClass,
  Card,
  cn,
  Money,
  Notice,
  TimeWAT,
  WindowWAT,
} from "@/components/ui";
import { config } from "@/lib/config";
import { formatDateWAT, localDateWAT, requestTime } from "@/lib/time";
import { serviceDateFor, vendorPage } from "@/lib/vendor-page";
import { vendorOverview } from "@/modules/analytics";
import { getVendorAdmin } from "@/modules/catalog";
import { getPlan } from "@/modules/planning";
import { vendorReviews } from "@/modules/reviews";
import { RatingLine, Stars } from "@/components/reviews/stars";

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
  const [vendor, overview, reviews] = await Promise.all([
    getVendorAdmin(m.vendorId),
    vendorOverview(m.vendorId, date, config().DATA_MODE),
    vendorReviews(m.vendorId, 3),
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
  const todayWAT = localDateWAT(new Date(now));
  const isToday = date === todayWAT;
  const nextPickup = overview.nextDeadlines[0] ?? null;
  // A real photo of a dish on today's menu, when one exists; otherwise the header stays plain.
  const headerPhoto =
    (vendor?.items ?? [])
      .filter((i) => i.active && !i.archived)
      .map((i) => foodPhotoFor(i.name))
      .find((p) => p !== null) ?? null;
  // Each published dish with its portion budget for this service day (paid = allocated, held = unpaid holds).
  const dishes = (vendor?.items ?? [])
    .filter((i) => i.active && !i.archived)
    .map((item) => ({
      item,
      budget: day?.budgets.find((b) => b.menuItemId === item.id) ?? null,
    }))
    .sort(
      (a, b) =>
        (b.budget?.allocatedPortions ?? -1) -
        (a.budget?.allocatedPortions ?? -1),
    );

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
      <header className="relative overflow-hidden rounded-[24px] border border-border bg-[radial-gradient(120%_140%_at_100%_0%,#fbd98a_0%,#fde9c0_45%,#fbe6dc_100%)] px-5 py-6 sm:px-7">
        {headerPhoto && (
          <FoodPhotoCircle
            photo={headerPhoto}
            sizes="208px"
            caption={false}
            className="pointer-events-none absolute -bottom-16 right-10 hidden w-40 xl:block"
          />
        )}
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-dark">
              {formatDateWAT(date)}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              {isToday ? `Today at ${m.vendorName}` : m.vendorName}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <Badge tone={vendor?.published ? "success" : "neutral"}>
                {vendor?.published ? "Taking orders" : "Not published"}
              </Badge>
            </p>
            <p className="mt-4 flex flex-wrap items-baseline gap-x-2 text-cocoa/85">
              <span className="font-display text-4xl font-semibold leading-none text-ink tabular">
                {overview.paidToCookPortions}
              </span>
              <span>
                paid plate{overview.paidToCookPortions === 1 ? "" : "s"} to cook
              </span>
              {nextPickup && (
                <span>
                  · next pickup{" "}
                  <strong className="font-semibold text-ink">
                    <TimeWAT iso={nextPickup.promisedStart} />
                  </strong>
                </span>
              )}
            </p>
          </div>
          <form className="flex items-center gap-2" action="/vendor">
            <label htmlFor="date" className="sr-only">
              Service date
            </label>
            <input
              id="date"
              type="date"
              name="date"
              defaultValue={date}
              className="h-10 rounded-full border border-border bg-surface px-3 text-sm"
            />
            <button
              type="submit"
              className="h-10 rounded-full bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-cocoa"
            >
              Show
            </button>
          </form>
        </div>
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
        <Notice
          tone="info"
          title={`No service day today (${formatDateWAT(todayWAT)})`}
        >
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

      <section
        aria-label="Service figures"
        className="grid grid-cols-2 gap-3 md:grid-cols-6 lg:grid-cols-5"
      >
        <Kpi
          className="md:col-span-2"
          label="Paid, to cook"
          value={String(overview.paidToCookPortions)}
          hint={
            config().PAYMENT_MODE === "mock"
              ? "Paid portions not cooked yet"
              : "Verified with Novac, not cooked yet"
          }
          icon={ClipboardList}
          tone={KPI_TONES.primary}
        />
        <Kpi
          className="md:col-span-2"
          label="Preparing"
          value={String(overview.preparing)}
          hint="Orders on the stove"
          icon={ChefHat}
          tone={KPI_TONES.amber}
        />
        <Kpi
          className="md:col-span-2"
          label="Ready"
          value={String(overview.ready)}
          hint="Waiting at the counter"
          icon={ConciergeBell}
          tone={KPI_TONES.blue}
        />
        <Kpi
          className="md:col-span-3"
          label="Collected"
          value={String(overview.collectedToday)}
          hint="Handed over with a pickup code"
          icon={CircleCheckBig}
          tone={KPI_TONES.green}
        />
        <Kpi
          className="col-span-2 md:col-span-3"
          label="Unpaid holds"
          value={String(overview.liveHolds.portions)}
          hint="Estimates, not paid"
          icon={Hourglass}
          tone={KPI_TONES.ink}
        />
      </section>

      {dishes.length > 0 && (
        <section aria-labelledby="menu-h">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="menu-h" className="text-lg font-semibold">
              {isToday ? "On the menu today" : "On the menu"}
            </h2>
            <p className="text-xs text-muted">
              <span className="mr-1 inline-block size-2 rounded-full bg-primary align-middle" />{" "}
              paid{" "}
              <span className="ml-2 mr-1 inline-block size-2 rounded-full bg-accent-dark/70 align-middle" />{" "}
              held, unpaid · tap a dish to see its orders
            </p>
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(10.5rem,1fr))]">
            {dishes.map(({ item, budget }) => {
              const total = budget?.totalPortions ?? 0;
              const paid = budget?.allocatedPortions ?? 0;
              const held = budget?.heldPortions ?? 0;
              const left = budget?.availablePortions ?? 0;
              const a = total ? Math.min(1, paid / total) : 0;
              const h = total ? Math.min(1 - a, held / total) : 0;
              return (
                <li key={item.id}>
                  <Link
                    href={`/vendor/orders?date=${date}&q=${encodeURIComponent(item.name)}`}
                    className="group flex h-full flex-col items-center rounded-[20px] border border-border bg-surface px-3 pb-3.5 pt-4 text-center shadow-card transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-showcase motion-reduce:hover:translate-y-0"
                  >
                    <span className="block size-20 rounded-full shadow-[0_12px_20px_-14px_rgb(43_26_16/0.6)] transition-transform duration-500 group-hover:rotate-[8deg] motion-reduce:group-hover:rotate-0">
                      <DishArt
                        name={item.name}
                        category={item.category}
                        size="fill"
                        className="rounded-full"
                      />
                    </span>
                    <p className="mt-3 line-clamp-2 text-sm font-semibold leading-tight">
                      {item.name}
                    </p>
                    {budget ? (
                      <>
                        <p className="mt-1.5 text-xs text-muted">
                          <span className="font-bold text-primary tabular">
                            {paid}
                          </span>{" "}
                          paid
                          {held > 0 && (
                            <>
                              {" "}
                              · <span className="tabular">{held}</span> held
                            </>
                          )}
                        </p>
                        <div
                          aria-hidden
                          className="relative mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
                        >
                          <div
                            className="absolute inset-y-0 left-0 w-full origin-left bg-primary"
                            style={{ transform: `scaleX(${a})` }}
                          />
                          <div
                            className="absolute inset-y-0 left-0 w-full origin-left bg-accent-dark/70"
                            style={{
                              transform: `translateX(${a * 100}%) scaleX(${h})`,
                            }}
                          />
                        </div>
                        <p
                          className={cn(
                            "mt-1.5 text-[11px]",
                            left <= 0
                              ? "font-semibold text-danger"
                              : "text-muted",
                          )}
                        >
                          {left <= 0 ? "Sold out" : `${left} of ${total} left`}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1.5 text-xs text-muted">
                        No portion limit set
                      </p>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section
        aria-labelledby="next-h"
        className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]"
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
              <div className="flex items-center gap-4">
                <span className="block size-16 shrink-0 rounded-full shadow-[0_12px_20px_-14px_rgb(43_26_16/0.6)]">
                  <DishArt
                    name={nextBatch.itemName}
                    size="fill"
                    className="rounded-full"
                  />
                </span>
                <p className="text-xl font-semibold leading-tight">
                  {nextBatch.quantity} × {nextBatch.itemName}
                </p>
              </div>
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
              {!plan
                ? "No service day on this date."
                : cooking.length
                  ? "Everything planned is already cooking."
                  : overview.ready > 0
                    ? `Nothing left to cook. ${overview.ready} paid order${overview.ready === 1 ? " is" : "s are"} ready at the counter.`
                    : overview.paidOpen.orders > 0
                      ? "Nothing left to cook for this date."
                      : "No paid orders for this date yet."}
            </p>
          )}
          {cooking.length > 0 && (
            <p className="mt-4 flex items-center gap-2 border-t border-border pt-3 text-sm text-muted">
              <Clock3 aria-hidden className="size-4" /> Cooking now:{" "}
              {cooking.map((b) => `${b.quantity} × ${b.itemName}`).join(", ")}
            </p>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold">Next pickups</h2>
          <p className="text-xs text-muted">Paid orders by pickup time.</p>
          {overview.nextDeadlines.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              {overview.ready > 0
                ? "Everything paid is cooked; see the counter for pickups."
                : "No paid orders waiting for this date."}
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
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-2">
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

        {/* Money, kept out of the way of service */}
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
          <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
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

      {/* What students said after collecting */}
      <section
        aria-labelledby="reviews-h"
        className="rounded-card border border-border bg-surface p-5 shadow-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="reviews-h" className="font-semibold">
              Reviews
            </h2>
            {reviews.summary && (
              <RatingLine
                average={reviews.summary.average}
                count={reviews.summary.count}
              />
            )}
          </div>
          {vendor && (
            <Link
              href={`/vendors/${vendor.slug}#reviews-h`}
              className="inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
            >
              As students see them <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          )}
        </div>
        {reviews.reviews.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            No reviews yet. Students can rate an order once they have collected
            it.
          </p>
        ) : (
          <ul className="mt-3 grid gap-3 md:grid-cols-3">
            {reviews.reviews.map((r) => (
              <li key={r.id} className="rounded-control bg-surface-2/60 p-3 text-sm">
                <Stars value={r.rating} />
                {r.comment && <p className="mt-1.5">&ldquo;{r.comment}&rdquo;</p>}
                <p className="mt-1.5 text-xs text-muted">
                  {r.firstName} · {formatDateWAT(r.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
