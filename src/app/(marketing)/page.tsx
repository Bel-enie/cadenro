import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { Reveal } from "@/components/motion";
import {
  ArrowRight,
  CalendarClock,
  ChefHat,
  CreditCard,
  QrCode,
  ShieldCheck,
  Soup,
  Timer,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import { config } from "@/lib/config";
import { localDateWAT } from "@/lib/time";
import { vendorOverview } from "@/modules/analytics";
import {
  getVendorBySlug,
  listPublishedVendors,
  type MenuItemDto,
  type VendorCardDto,
} from "@/modules/catalog";
import { getPlan } from "@/modules/planning";
import { one } from "@/lib/db";
import { DishArt, HeroSpread } from "@/components/food-art";
import { BrandFilm } from "@/components/marketing/brand-film";
import { EcosystemMarquee } from "@/components/marketing/ecosystem-marquee";
import { VendorCard } from "@/components/marketing/vendor-card";
import {
  Badge,
  DemoLabel,
  buttonClass,
  Money,
  TimeWAT,
  WindowWAT,
} from "@/components/ui";

export const dynamic = "force-dynamic";

type Dish = {
  item: MenuItemDto;
  vendor: VendorCardDto;
  leftToday: number | null;
};

async function landingData() {
  const vendors = await listPublishedVendors().catch(() => []);
  const dishes: Dish[] = [];
  for (const v of vendors.slice(0, 3)) {
    const full = await getVendorBySlug(v.slug, 1).catch(() => null);
    if (!full) continue;
    const today = full.days[0];
    for (const item of full.items.filter((i) => i.active && !i.archived)) {
      const b = today?.budgets.find((x) => x.menuItemId === item.id);
      dishes.push({
        item,
        vendor: v,
        leftToday: b ? b.availablePortions : null,
      });
    }
  }
  dishes.sort((a, b) => Number(a.item.priceKobo) - Number(b.item.priceKobo));

  const v = vendors[0];
  if (!v) return { vendors, dishes, preview: null };
  const today = localDateWAT();
  const day = await one<{ id: string; local_date: string }>(
    "select id, local_date::text from service_days where vendor_id = $1 and local_date >= $2::date order by local_date limit 1",
    [v.id, today],
  ).catch(() => undefined);
  const [overview, planView] = await Promise.all([
    vendorOverview(v.id, day?.local_date ?? today, config().DATA_MODE).catch(
      () => null,
    ),
    day ? getPlan(v.id, day.id).catch(() => null) : null,
  ]);
  return {
    vendors,
    dishes,
    preview: overview
      ? { vendor: v, overview, plan: planView?.plan ?? null }
      : null,
  };
}

const WAT = "Africa/Lagos";
const watDate = (d: string | Date) =>
  new Date(d).toLocaleDateString("en-CA", { timeZone: WAT });

/** "today", "tomorrow" or a short weekday, in West Africa Time. */
function dayLabel(iso: string): string {
  const target = watDate(iso);
  const today = watDate(new Date());
  if (target === today) return "today";
  if (target === watDate(new Date(Date.now() + 86_400_000))) return "tomorrow";
  return new Date(iso).toLocaleDateString("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: WAT,
  });
}

/** Older sample rows carried a "(demo)" suffix in their names; strip it if it is still there. */
const clean = (s: string) => s.replace(/\s*\(demo\)$/i, "");

const STEPS = [
  {
    icon: Soup,
    title: "Choose a plate and a pickup time",
    body: "Browse today’s menus and pick the window that suits your timetable. Both are held for you while you pay.",
  },
  {
    icon: CreditCard,
    title: "Pay once. We confirm it.",
    body: "Checkout with the payment provider. Your order turns paid the moment we have confirmed the payment ourselves.",
  },
  {
    icon: QrCode,
    title: "Collect with one scan",
    body: "When your food is ready you get an alert and a pickup code. Staff scan it once and hand over your plate.",
  },
];

const FAQ: Array<[string, string]> = [
  [
    "How does pickup work?",
    "When the kitchen marks your order ready you get an alert and a pickup code, as a QR and a short manual code. Staff scan it once at the counter. It works a single time and expires after your pickup window.",
  ],
  [
    "Are there fees?",
    "The platform fee is currently ₦0 and is always shown as its own line, so it can never hide inside a price. Kitchens set their own prices.",
  ],
  [
    "What if I pay and my pickup time fills up first?",
    "Your payment is recorded as received. If there is still room we re-reserve your plate automatically; otherwise support offers you another time or a refund. An order is never silently dropped.",
  ],
  [
    "Can I cancel?",
    "Unpaid reservations cancel instantly. Paid orders can request cancellation before cooking starts, under the kitchen's stated policy.",
  ],
  [
    "How do kitchens join?",
    "Create an account and request onboarding. An administrator approves the kitchen and its payment account before anything is published.",
  ],
];

export default async function LandingPage() {
  const { vendors, dishes, preview } = await landingData();
  const sample = config().DATA_MODE === "demo";
  const openNow = vendors.filter((x) => x.nextWindow && !x.salesPaused);
  const spotlight = openNow[0] ?? vendors[0];

  return (
    <>
      {/* Hero */}
      <section className="grain relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-2 lg:pb-24 lg:pt-20">
          <div className="enter-seq">
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              <LogoMark solid className="size-3.5" />{" "}
              {BRAND.tagline.replace(/\.$/, "")} · Ile-Ife
            </p>
            <h1 className="mt-5 text-balance text-[2.6rem] font-semibold leading-[1.04] sm:text-6xl lg:text-[4rem]">
              Hot food, ready{" "}
              <span className="text-primary">when you walk up.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Order from kitchens on campus, choose a pickup time, pay once and
              skip the queue. Kitchens cook what is already sold, so your plate
              is hot when you arrive.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/marketplace"
                className={buttonClass("primary", "lg")}
              >
                Browse today&apos;s menus{" "}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/for-vendors"
                className={buttonClass("secondary", "lg")}
              >
                I run a kitchen
              </Link>
            </div>
            {spotlight?.nextWindow && (
              <p
                className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"
                aria-live="off"
              >
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span
                    aria-hidden
                    className="size-2 rounded-full bg-primary"
                  />
                  {openNow.length} kitchen{openNow.length === 1 ? "" : "s"}{" "}
                  taking pre-orders
                </span>
                <span className="text-muted">
                  · next pickup {dayLabel(spotlight.nextWindow.start)}{" "}
                  <TimeWAT iso={spotlight.nextWindow.start} /> ·{" "}
                  {spotlight.nextWindow.availableUnits} plates left
                </span>
                {sample && <DemoLabel />}
              </p>
            )}
            <ul className="mt-8 grid gap-3 text-sm text-muted sm:grid-cols-3">
              <li className="flex gap-2">
                <ShieldCheck
                  className="mt-0.5 size-4 shrink-0 text-primary"
                  aria-hidden
                />{" "}
                Paid means we confirmed it with the payment provider.
              </li>
              <li className="flex gap-2">
                <CalendarClock
                  className="mt-0.5 size-4 shrink-0 text-primary"
                  aria-hidden
                />{" "}
                Your plate and your pickup time are reserved together.
              </li>
              <li className="flex gap-2">
                <QrCode
                  className="mt-0.5 size-4 shrink-0 text-primary"
                  aria-hidden
                />{" "}
                One code, one scan, one handover.
              </li>
            </ul>
          </div>

          <div className="group/hero relative animate-enter [animation-delay:140ms] lg:pl-6">
            <BrandFilm />
            {/* Live cards sit under the film so the scene and the mark stay clear. */}
            <div className="mt-5 grid grid-cols-2 gap-3">
              {spotlight?.nextWindow ? (
                <div className="lift rounded-card border border-border bg-surface p-3 shadow-card">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                    Next pickup
                  </p>
                  <p className="mt-1 font-semibold leading-tight">
                    {clean(spotlight.name)}
                  </p>
                  <p className="mt-0.5 text-sm text-primary">
                    <span className="capitalize">
                      {dayLabel(spotlight.nextWindow.start)}
                    </span>
                    ,{" "}
                    <WindowWAT
                      start={spotlight.nextWindow.start}
                      end={spotlight.nextWindow.end}
                    />
                  </p>
                  <p className="text-xs text-muted">
                    {spotlight.nextWindow.availableUnits} plates left
                  </p>
                </div>
              ) : (
                <div />
              )}
              <div className="lift rounded-card border border-border bg-ink p-3 text-white shadow-card">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-white/60">
                    Pickup code
                  </p>
                  <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-ink">
                    Illustration
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <span
                    aria-hidden
                    className="grid size-12 shrink-0 grid-cols-4 gap-0.5 rounded bg-white p-1"
                  >
                    {Array.from({ length: 16 }, (_, i) => (
                      <span
                        key={i}
                        className={`rounded-[1px] ${[0, 1, 3, 4, 6, 9, 10, 12, 13, 15].includes(i) ? "bg-ink" : "bg-white"}`}
                      />
                    ))}
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Ready for pickup</p>
                    <p className="text-xs text-white/70">
                      One scan at the counter
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <EcosystemMarquee />

      {/* On the menu today */}
      <section
        id="menu"
        aria-labelledby="menu-today"
        className="scroll-mt-20 bg-canvas"
      >
        <Reveal>
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                  On the menu today
                </p>
                <h2
                  id="menu-today"
                  className="mt-2 text-3xl font-semibold sm:text-4xl"
                >
                  What campus kitchens are cooking
                </h2>
                <p className="mt-2 max-w-2xl text-muted">
                  Current prices and portions, straight from each kitchen&apos;s
                  published menu.
                </p>
              </div>
              <Link
                href="/marketplace"
                className={buttonClass("secondary", "sm")}
              >
                All menus <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            {dishes.length ? (
              <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {dishes.slice(0, 6).map(({ item, vendor, leftToday }) => (
                  <li key={item.id}>
                    <Link
                      href={`/vendors/${vendor.slug}`}
                      className="group flex h-full gap-4 rounded-card border border-border bg-surface p-4 transition-shadow hover:shadow-showcase"
                    >
                      <DishArt
                        name={item.name}
                        category={item.category}
                        size="lg"
                      />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <p className="font-display text-lg font-semibold leading-tight">
                          {clean(item.name)}
                        </p>
                        <p className="mt-0.5 text-sm text-muted">
                          {clean(vendor.name)}
                        </p>
                        <p className="mt-auto flex items-center justify-between pt-3 text-sm">
                          <span className="text-lg font-semibold text-primary">
                            <Money kobo={item.priceKobo} />
                          </span>
                          <span className="text-muted">
                            {leftToday === null
                              ? `${item.prepMinutes} min prep`
                              : leftToday <= 0
                                ? "Sold out today"
                                : `${leftToday} left today`}
                          </span>
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-8 rounded-card border border-dashed border-border p-6 text-sm text-muted">
                No dishes published yet.
              </p>
            )}
          </div>
        </Reveal>
      </section>

      {/* How it works */}
      <section
        id="how"
        aria-labelledby="how-h"
        className="scroll-mt-20 border-y border-border bg-surface"
      >
        <Reveal>
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              How it works
            </p>
            <h2
              id="how-h"
              className="mt-2 max-w-2xl text-3xl font-semibold sm:text-4xl"
            >
              Pick a plate. Pay once. Walk up and collect.
            </h2>
            <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary font-display text-base font-semibold text-white tabular">
                      {i + 1}
                    </span>
                    <span aria-hidden className="h-px flex-1 bg-border" />
                    <s.icon className="size-5 text-accent-dark" aria-hidden />
                  </div>
                  <p className="mt-5 text-xl font-semibold">{s.title}</p>
                  <p className="mt-2 text-muted">{s.body}</p>
                </li>
              ))}
            </ol>
            <p className="mt-10 text-sm text-muted">
              Changed your mind? Unpaid reservations cancel instantly, and paid
              orders can be cancelled before cooking starts.{" "}
              <Link
                href="/how-it-works"
                className="font-medium text-primary hover:underline"
              >
                Every step in detail
              </Link>
            </p>
          </div>
        </Reveal>
      </section>

      {/* For kitchens */}
      <section
        id="kitchens"
        aria-labelledby="kitchens-h"
        className="scroll-mt-20 bg-cocoa text-white"
      >
        <Reveal>
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:py-20">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                For kitchens
              </p>
              <h2
                id="kitchens-h"
                className="mt-2 text-3xl font-semibold sm:text-4xl"
              >
                Cook what is already sold
              </h2>
              <p className="mt-4 text-white/75">
                Every paid plate arrives with its pickup time. Cadenro turns
                them into a cooking plan, runs the kitchen board, and checks
                pickup codes at the counter.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-white/80">
                <li className="flex gap-2">
                  <ChefHat
                    className="mt-0.5 size-4 shrink-0 text-accent"
                    aria-hidden
                  />{" "}
                  Paid plates and unpaid holds, side by side, for every pickup
                  time.
                </li>
                <li className="flex gap-2">
                  <Timer
                    className="mt-0.5 size-4 shrink-0 text-accent"
                    aria-hidden
                  />{" "}
                  When to start each batch, and an honest warning when something
                  cannot be ready.
                </li>
                <li className="flex gap-2">
                  <CreditCard
                    className="mt-0.5 size-4 shrink-0 text-accent"
                    aria-hidden
                  />{" "}
                  Money received, refunds and exceptions in one ledger you can
                  export.
                </li>
              </ul>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/for-vendors"
                  className={buttonClass("accent", "lg")}
                >
                  Kitchen tools
                </Link>
                <Link
                  href="/auth/sign-in?as=owner"
                  className="inline-flex h-12 items-center px-2 text-sm font-medium text-white/80 hover:text-white"
                >
                  See the kitchen workspace
                </Link>
              </div>
            </div>
            <KitchenPreview preview={preview} />
          </div>
        </Reveal>
      </section>

      {/* Kitchens taking pre-orders */}
      <section
        aria-labelledby="market"
        className="border-b border-border bg-surface"
      >
        <Reveal>
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id="market" className="text-3xl font-semibold sm:text-4xl">
                  Kitchens taking pre-orders
                </h2>
                <p className="mt-2 max-w-2xl text-muted">
                  Prices and pickup times are live. Open a kitchen to see its
                  full menu.
                </p>
              </div>
              <Link
                href="/marketplace"
                className={buttonClass("secondary", "sm")}
              >
                Open all menus <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            {vendors.length ? (
              <ul className="mt-8 grid gap-4 md:grid-cols-2">
                {vendors.slice(0, 2).map((v) => (
                  <VendorCard key={v.id} v={v} />
                ))}
              </ul>
            ) : (
              <p className="mt-8 rounded-card border border-dashed border-border p-6 text-sm text-muted">
                No kitchens published yet.
              </p>
            )}
          </div>
        </Reveal>
      </section>

      {/* FAQ */}
      <section
        aria-labelledby="faq"
        className="mx-auto max-w-3xl px-4 py-16 sm:px-6"
      >
        <Reveal>
          <h2 id="faq" className="text-3xl font-semibold sm:text-4xl">
            Questions
          </h2>
          <div className="mt-6 divide-y divide-border">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                  {q}
                  <span
                    aria-hidden
                    className="text-muted transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-2 text-sm text-muted">{a}</p>
              </details>
            ))}
          </div>
          <p className="mt-4 text-sm text-muted">
            More in the{" "}
            <Link
              href="/help"
              className="font-medium text-primary hover:underline"
            >
              help centre
            </Link>
            .
          </p>
        </Reveal>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <Reveal>
          <div className="grain relative overflow-hidden rounded-showcase bg-primary px-6 py-12 text-white shadow-showcase sm:px-12">
            <div className="relative z-10 max-w-xl">
              <h2 className="text-3xl font-semibold sm:text-4xl">
                Lunch sorted before the lecture ends.
              </h2>
              <p className="mt-2 text-white/85">
                Reserve a plate and a pickup time, pay once, and collect with a
                single scan.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/marketplace"
                  className={buttonClass("accent", "lg")}
                >
                  Browse menus
                </Link>
                <Link
                  href="/auth/sign-up"
                  className={buttonClass("secondary", "lg")}
                >
                  Create an account
                </Link>
              </div>
            </div>
            <div
              className="pointer-events-none absolute -right-6 -top-8 hidden w-[320px] opacity-90 md:block"
              aria-hidden
            >
              <HeroSpread />
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}

function KitchenPreview({
  preview,
}: {
  preview: Awaited<ReturnType<typeof landingData>>["preview"];
}) {
  if (!preview) {
    return (
      <div className="rounded-showcase border border-white/15 bg-white/5 p-6">
        <p className="text-sm font-semibold">Kitchen overview</p>
        <p className="mt-2 text-sm text-white/70">
          Paid demand, the next deadline and the cooking plan appear here once a
          kitchen is published.
        </p>
      </div>
    );
  }
  const { vendor, overview, plan } = preview;
  const next = overview.nextDeadlines[0];
  return (
    <div className="relative" aria-label="Kitchen overview preview">
      <div className="rounded-showcase border border-border bg-surface p-5 text-ink shadow-showcase">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">
              Kitchen overview · today
            </p>
            <p className="font-semibold">{clean(vendor.name)}</p>
          </div>
          {vendor.isDemo && <DemoLabel />}
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
          <div className="rounded-control bg-primary-soft p-3">
            <dt className="text-xs text-muted">Paid plates</dt>
            <dd className="text-2xl font-semibold tabular text-primary">
              {overview.paidOpen.portions}
            </dd>
          </div>
          <div className="rounded-control bg-surface-2 p-3">
            <dt className="text-xs text-muted">Unpaid holds</dt>
            <dd className="text-2xl font-semibold tabular">
              {overview.liveHolds.portions}
            </dd>
          </div>
          <div className="rounded-control bg-surface-2 p-3">
            <dt className="text-xs text-muted">Received today</dt>
            <dd className="text-lg font-semibold">
              <Money kobo={overview.verifiedGrossTodayKobo} />
            </dd>
          </div>
        </dl>
        {next && (
          <p className="mt-4 text-sm text-muted">
            Next deadline:{" "}
            <span className="font-medium text-ink">{next.publicReference}</span>
            , {next.portions} plate(s) at <TimeWAT iso={next.promisedStart} />
          </p>
        )}
      </div>
      {plan && (
        <div className="-mt-6 ml-6 rounded-showcase border border-white/10 bg-ink p-5 text-white shadow-showcase sm:ml-12">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wide text-white/60">
              Cooking plan
            </p>
            <Badge tone={plan.summary.feasible ? "success" : "warning"}>
              {plan.summary.feasible
                ? "On track"
                : `${plan.summary.atRiskPortions} at risk`}
            </Badge>
          </div>
          <ul className="mt-3 space-y-2 text-sm">
            {plan.batches.slice(0, 3).map((b) => (
              <li
                key={b.id}
                className="flex items-center justify-between gap-3 rounded-control bg-white/10 px-3 py-2"
              >
                <span className="inline-flex items-center gap-2">
                  <DishArt
                    name={b.itemName}
                    size="sm"
                    className="size-8 rounded-lg"
                  />
                  {b.quantity} × {clean(b.itemName)}
                </span>
                <span className="tabular text-white/70">
                  <TimeWAT iso={new Date(b.startAt)} /> →{" "}
                  <TimeWAT iso={new Date(b.endAt)} />
                </span>
              </li>
            ))}
            {plan.batches.length === 0 && (
              <li className="text-white/70">
                {plan.summary.atRiskPortions > 0
                  ? `Nothing can start now: ${plan.summary.atRiskPortions} paid plate(s) are past their pickup time, so they are flagged instead of being given a new promise.`
                  : "No paid orders for this day yet."}
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
