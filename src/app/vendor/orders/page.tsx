import type { Metadata } from "next";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  CalendarDays,
  ChefHat,
  CircleCheckBig,
  ClipboardList,
  Download,
  Hourglass,
  Timer,
  X,
} from "lucide-react";
import { AutoRefresh } from "@/components/auto-refresh";
import { Flash } from "@/components/flash";
import { PrintButton } from "@/components/print-button";
import { ScrollToFocus } from "@/components/scroll-to-focus";
import { cn, EmptyState, Notice } from "@/components/ui";
import { OrderCard } from "@/components/vendor/order-card";
import { MANAGERS } from "@/lib/auth";
import {
  formatDateWAT,
  formatTimeWAT,
  localDateWAT,
  requestTime,
} from "@/lib/time";
import { serviceDateFor, vendorPage } from "@/lib/vendor-page";
import { listVendorOrders } from "@/modules/orders";
import {
  averagePrepMinutes,
  BOARD_TABS,
  matchesTab,
  paginate,
  parseBoardTab,
  searchOrders,
  tabCounts,
  type BoardTab,
} from "@/modules/orders/board";

export const metadata: Metadata = { title: "Orders overview" };

const PAGE_SIZE = 8;
const pill =
  "inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2";

function Kpi({
  label,
  value,
  unit,
  hint,
  icon: Icon,
  tone,
  className,
}: {
  className?: string;
  label: string;
  value: string;
  unit?: string;
  hint: string;
  icon: LucideIcon;
  tone: { text: string; chip: string };
}) {
  return (
    <div
      className={cn(
        "flex flex-col rounded-[20px] border border-border bg-surface p-5 shadow-card lg:col-span-1",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        <span
          aria-hidden
          className={cn(
            "grid size-9 place-items-center rounded-full",
            tone.chip,
          )}
        >
          <Icon className="size-[18px]" />
        </span>
      </div>
      <p
        className={cn(
          "tabular mt-5 text-[34px] font-bold leading-none tracking-[-0.03em]",
          tone.text,
        )}
      >
        {value}
        {unit && (
          <span className="ml-1.5 text-base font-semibold tracking-normal text-muted">
            {unit}
          </span>
        )}
      </p>
      <p className="mt-2.5 text-xs text-muted">{hint}</p>
    </div>
  );
}

export default async function VendorOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    date?: string;
    filter?: string;
    q?: string;
    page?: string;
    focus?: string;
    ok?: string;
    error?: string;
  }>;
}) {
  const sp = await searchParams;
  const { m } = await vendorPage("/vendor/orders");
  const { date, fellBack } = await serviceDateFor(m.vendorId, sp.date);
  const now = requestTime();
  const todayWAT = localDateWAT(new Date(now));
  const isToday = date === todayWAT;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const focus = sp.focus && /^[0-9a-f-]{36}$/i.test(sp.focus) ? sp.focus : null;

  const all = await listVendorOrders(m.vendorId, date, "all", 200);
  const searched = searchOrders(all, q);
  const counts = tabCounts(searched);
  const tab: BoardTab = parseBoardTab(sp.filter);
  const inTab = searched.filter((o) => matchesTab(o, tab));

  // A notification link (?focus=) opens the page that holds that order.
  const focusIndex = focus ? inTab.findIndex((o) => o.id === focus) : -1;
  const requestedPage =
    focusIndex >= 0
      ? Math.floor(focusIndex / PAGE_SIZE) + 1
      : Number(sp.page ?? 1);
  const { items, page, pages } = paginate(inTab, requestedPage, PAGE_SIZE);

  // KPIs describe the whole service day (not the search), from recorded states and times only.
  const day = tabCounts(all);
  const prep = averagePrepMinutes(all);
  const nextToStart = all
    .filter((o) => matchesTab(o, "to_start"))
    .sort(
      (a, b) => Date.parse(a.promisedStart) - Date.parse(b.promisedStart),
    )[0];

  const href = (over: {
    filter?: BoardTab;
    page?: number;
    q?: string | null;
  }) => {
    const u = new URLSearchParams();
    if (sp.date) u.set("date", date);
    const f = over.filter ?? tab;
    if (f !== "all") u.set("filter", f);
    const qq = over.q === null ? "" : (over.q ?? q);
    if (qq) u.set("q", qq);
    const p = over.page ?? 1;
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return s ? `/vendor/orders?${s}` : "/vendor/orders";
  };
  const back = href({ page });
  const dayLabel = isToday ? "Today" : formatDateWAT(date);

  return (
    <div>
      <AutoRefresh seconds={20} />
      {focus && focusIndex >= 0 && <ScrollToFocus id={`order-${focus}`} />}

      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="font-sans text-[28px] font-bold leading-tight tracking-[-0.025em] sm:text-[32px]">
            Orders overview
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            {dayLabel}: what the kitchen owes, from verified payments. Unpaid
            holds are estimates and stay in their own tab.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <PrintButton />
          {MANAGERS.includes(m.role) ? (
            <a
              href={`/api/v1/vendor/${m.vendorId}/orders.csv?date=${date}`}
              download
              className={pill}
            >
              <Download className="size-4 text-muted" aria-hidden /> Export
            </a>
          ) : (
            <span
              className={cn(
                pill,
                "cursor-not-allowed opacity-60 hover:bg-surface",
              )}
              title="Exports are for owners and managers"
              aria-disabled="true"
            >
              <Download className="size-4 text-muted" aria-hidden /> Export
            </span>
          )}
          <form
            action="/vendor/orders"
            className="flex h-10 items-center gap-1 rounded-full border border-border bg-surface pl-3.5 pr-1"
          >
            {tab !== "all" && <input type="hidden" name="filter" value={tab} />}
            <CalendarDays className="size-4 text-muted" aria-hidden />
            <label htmlFor="orders-date" className="sr-only">
              Service day
            </label>
            <input
              id="orders-date"
              type="date"
              name="date"
              defaultValue={date}
              className="h-8 bg-transparent px-1 text-sm font-medium text-ink focus:outline-none"
            />
            <button
              type="submit"
              className="h-8 rounded-full bg-ink px-3.5 text-xs font-semibold text-white transition-colors hover:bg-cocoa"
            >
              Show
            </button>
          </form>
        </div>
      </header>

      <div className="mt-5">
        <Flash ok={sp.ok} error={sp.error} />
        {fellBack && (
          <Notice
            tone="info"
            className="mb-4"
            title={`No service day today (${formatDateWAT(todayWAT)})`}
          >
            Showing the next scheduled service day, {formatDateWAT(date)}. Pick
            another date above to look elsewhere.
          </Notice>
        )}
      </div>

      <section
        aria-label="Service day at a glance"
        className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-6 lg:grid-cols-5"
      >
        <Kpi
          className="md:col-span-2"
          label="Paid orders"
          value={String(day.all)}
          hint={
            day.holds > 0
              ? `${day.holds} unpaid hold${day.holds === 1 ? "" : "s"} not counted`
              : "Verified payments only"
          }
          icon={ClipboardList}
          tone={{ text: "text-ink", chip: "bg-surface-2 text-ink" }}
        />
        <Kpi
          className="md:col-span-2"
          label="To start"
          value={String(day.to_start)}
          hint={
            nextToStart
              ? `Next pickup ${formatTimeWAT(nextToStart.promisedStart)} WAT`
              : "Nothing waiting"
          }
          icon={Hourglass}
          tone={{
            text: "text-primary",
            chip: "bg-primary-soft text-primary-dark",
          }}
        />
        <Kpi
          className="md:col-span-2"
          label="Preparing"
          value={String(day.preparing)}
          hint={`${day.ready} ready for pickup`}
          icon={ChefHat}
          tone={{
            text: "text-[#a86a00]",
            chip: "bg-accent-soft text-[#7a5300]",
          }}
        />
        <Kpi
          className="md:col-span-3"
          label="Avg prep time"
          value={
            !prep ? "–" : prep.minutes < 1 ? "<1" : prep.minutes.toFixed(1)
          }
          unit={prep ? "min" : undefined}
          hint={
            prep
              ? `Measured over ${prep.measured} order${prep.measured === 1 ? "" : "s"}`
              : "Shows once an order is marked ready"
          }
          icon={Timer}
          tone={{ text: "text-[#2f4f86]", chip: "bg-[#e6ecf6] text-[#2f4f86]" }}
        />
        <Kpi
          className="col-span-2 md:col-span-3"
          label="Collected"
          value={String(day.collected)}
          hint="Handed over with a pickup code"
          icon={CircleCheckBig}
          tone={{ text: "text-[#24613a]", chip: "bg-[#e3efe6] text-[#24613a]" }}
        />
      </section>

      <section aria-labelledby="orders-list-h" className="mt-9">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="orders-list-h"
            className="font-sans text-xl font-bold tracking-[-0.02em]"
          >
            {isToday ? "Today’s orders" : `Orders for ${formatDateWAT(date)}`}
          </h2>
          {q && (
            <p className="flex items-center gap-2 text-sm text-muted">
              {searched.length} match{searched.length === 1 ? "" : "es"} for “
              {q}”
              <Link
                href={href({ q: null })}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-2"
              >
                <X className="size-3" aria-hidden /> Clear
              </Link>
            </p>
          )}
        </div>

        <nav
          aria-label="Order status"
          className="-mx-4 mt-4 overflow-x-auto px-4 pb-1 print:hidden sm:mx-0 sm:px-0"
        >
          <ul className="flex w-max gap-2">
            {BOARD_TABS.map((t) => {
              const active = t.key === tab;
              return (
                <li key={t.key}>
                  <Link
                    href={href({ filter: t.key })}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-10 items-center gap-2 rounded-full pl-4 pr-1.5 text-sm font-medium transition-colors duration-[140ms]",
                      active
                        ? "bg-ink text-white"
                        : "border border-border bg-surface text-ink/80 hover:bg-surface-2 hover:text-ink",
                    )}
                  >
                    {t.label}
                    <span
                      className={cn(
                        "tabular grid h-7 min-w-7 place-items-center rounded-full px-2 text-xs font-semibold",
                        active
                          ? "bg-white/15 text-white"
                          : "bg-surface-2 text-muted",
                        t.key === "problems" &&
                          counts.problems > 0 &&
                          !active &&
                          "bg-danger-bg text-danger",
                      )}
                    >
                      {counts[t.key]}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="mt-5">
          {items.length === 0 ? (
            <EmptyState
              title={q ? "No orders match" : "No orders here yet"}
              body={
                q
                  ? `Nothing in “${BOARD_TABS.find((t) => t.key === tab)!.label}” matches “${q}”.`
                  : `Nothing is “${BOARD_TABS.find((t) => t.key === tab)!.label.toLowerCase()}” for ${isToday ? "today" : formatDateWAT(date)}. This page refreshes on its own.`
              }
            />
          ) : (
            <ul className="flex flex-col gap-4">
              {items.map((o) => (
                <li key={o.id}>
                  <OrderCard
                    order={o}
                    vendorId={m.vendorId}
                    role={m.role}
                    back={back}
                    now={now}
                    focused={o.id === focus}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        {pages > 1 && (
          <nav
            aria-label="Pages"
            className="mt-6 flex flex-wrap items-center justify-between gap-3 print:hidden"
          >
            <p className="text-sm text-muted">
              Showing{" "}
              <span className="tabular font-medium text-ink">
                {(page - 1) * PAGE_SIZE + 1}–
                {Math.min(page * PAGE_SIZE, inTab.length)}
              </span>{" "}
              of{" "}
              <span className="tabular font-medium text-ink">
                {inTab.length}
              </span>
            </p>
            <ul className="flex items-center gap-1.5">
              <li>
                {page > 1 ? (
                  <Link
                    href={href({ page: page - 1 })}
                    className={cn(pill, "h-9 px-3.5")}
                  >
                    Previous
                  </Link>
                ) : (
                  <span
                    aria-disabled="true"
                    className={cn(
                      pill,
                      "h-9 px-3.5 opacity-50 hover:bg-surface",
                    )}
                  >
                    Previous
                  </span>
                )}
              </li>
              {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
                <li key={p}>
                  <Link
                    href={href({ page: p })}
                    aria-current={p === page ? "page" : undefined}
                    className={cn(
                      "tabular grid size-9 place-items-center rounded-full text-sm font-medium transition-colors",
                      p === page
                        ? "bg-primary text-white"
                        : "text-ink/80 hover:bg-surface-2",
                    )}
                  >
                    {p}
                  </Link>
                </li>
              ))}
              <li>
                {page < pages ? (
                  <Link
                    href={href({ page: page + 1 })}
                    className={cn(pill, "h-9 px-3.5")}
                  >
                    Next
                  </Link>
                ) : (
                  <span
                    aria-disabled="true"
                    className={cn(
                      pill,
                      "h-9 px-3.5 opacity-50 hover:bg-surface",
                    )}
                  >
                    Next
                  </span>
                )}
              </li>
            </ul>
          </nav>
        )}
      </section>
    </div>
  );
}
