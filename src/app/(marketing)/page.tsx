import Link from "next/link";
import { ArrowRight, BadgeCheck, CalendarClock, ChefHat, CreditCard, LineChart, QrCode, Scale, ShieldCheck, Soup, Timer } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { config } from "@/lib/config";
import { localDateWAT } from "@/lib/time";
import { vendorOverview } from "@/modules/analytics";
import { getVendorBySlug, listPublishedVendors, type MenuItemDto, type VendorCardDto } from "@/modules/catalog";
import { getPlan } from "@/modules/planning";
import { one } from "@/lib/db";
import { DishArt, HeroSpread } from "@/components/food-art";
import { PlannerPlayground } from "@/components/marketing/planner-playground";
import { VendorCard } from "@/components/marketing/vendor-card";
import { Badge, Card, DemoLabel, buttonClass, Money, TimeWAT, WindowWAT } from "@/components/ui";

export const dynamic = "force-dynamic";

type Dish = { item: MenuItemDto; vendor: VendorCardDto; leftToday: number | null };

async function landingData() {
  const vendors = await listPublishedVendors().catch(() => []);
  const dishes: Dish[] = [];
  for (const v of vendors.slice(0, 3)) {
    const full = await getVendorBySlug(v.slug, 1).catch(() => null);
    if (!full) continue;
    const today = full.days[0];
    for (const item of full.items.filter((i) => i.active && !i.archived)) {
      const b = today?.budgets.find((x) => x.menuItemId === item.id);
      dishes.push({ item, vendor: v, leftToday: b ? b.availablePortions : null });
    }
  }
  dishes.sort((a, b) => Number(a.item.priceKobo) - Number(b.item.priceKobo));

  const v = vendors[0];
  if (!v) return { vendors, dishes, preview: null };
  const today = localDateWAT();
  const day = await one<{ id: string; local_date: string }>("select id, local_date::text from service_days where vendor_id = $1 and local_date >= $2::date order by local_date limit 1", [v.id, today]).catch(() => undefined);
  const [overview, planView] = await Promise.all([vendorOverview(v.id, day?.local_date ?? today, config().DATA_MODE).catch(() => null), day ? getPlan(v.id, day.id).catch(() => null) : null]);
  return { vendors, dishes, preview: overview ? { vendor: v, overview, plan: planView?.plan ?? null } : null };
}

const WAT = "Africa/Lagos";
const watDate = (d: string | Date) => new Date(d).toLocaleDateString("en-CA", { timeZone: WAT });

/** "today", "tomorrow" or a short weekday, in West Africa Time. */
function dayLabel(iso: string): string {
  const target = watDate(iso);
  const today = watDate(new Date());
  if (target === today) return "today";
  if (target === watDate(new Date(Date.now() + 86_400_000))) return "tomorrow";
  return new Date(iso).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short", timeZone: WAT });
}

export default async function LandingPage() {
  const { vendors, dishes, preview } = await landingData();
  const demo = config().DATA_MODE === "demo";
  const openNow = vendors.filter((x) => x.nextWindow && !x.salesPaused);
  const spotlight = openNow[0] ?? vendors[0];

  return (
    <>
      {/* Availability strip */}
      <section aria-label="Kitchens open today" className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-sm sm:px-6">
          {vendors.length ? (
            <>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span aria-hidden className="size-2 rounded-full bg-primary" />
                {openNow.length} of {vendors.length} {demo ? "demo " : ""}kitchen{vendors.length === 1 ? "" : "s"} taking pre-orders right now
              </span>
              {openNow.slice(0, 3).map((x) => (
                <span key={x.id} className="text-muted">
                  {x.name.replace(/\s*\(demo\)$/i, "")}: next pickup {dayLabel(x.nextWindow!.start)} <TimeWAT iso={x.nextWindow!.start} /> · {x.nextWindow!.availableUnits} plates left
                </span>
              ))}
              {demo && <DemoLabel>Seeded demo data</DemoLabel>}
            </>
          ) : (
            <span className="text-muted">No kitchens are published yet. In demo mode, seed the fictional campus kitchens with <code className="font-mono text-xs">npm run db:seed</code>.</span>
          )}
        </div>
      </section>

      {/* Hero */}
      <section className="grain relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-24 lg:pt-16">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              <Soup className="size-3.5" aria-hidden /> Campus food, ordered ahead · Ile-Ife
            </p>
            <h1 className="mt-5 text-balance text-[2.6rem] font-semibold leading-[1.04] sm:text-6xl lg:text-[4rem]">
              Hot food, ready <span className="text-primary">when you walk up.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Pre-order jollof, fried rice, amala, grilled fish and more from kitchens on campus. Pay once, choose a pickup window, and skip the queue. Kitchens see what is already sold, so they cook the right amount on time.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/marketplace" className={buttonClass("primary", "lg")}>
                Browse today&apos;s menus <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link href="/for-vendors" className={buttonClass("secondary", "lg")}>
                I run a kitchen
              </Link>
            </div>
            <ul className="mt-8 grid gap-3 text-sm text-muted sm:grid-cols-3">
              <li className="flex gap-2">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> Paid means the server confirmed it with the payment provider.
              </li>
              <li className="flex gap-2">
                <CalendarClock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> Your plate and your window are reserved together; nothing is oversold.
              </li>
              <li className="flex gap-2">
                <QrCode className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> One code per order, scanned once at the counter.
              </li>
            </ul>
            <p className="mt-6 text-xs text-faint">
              {BRAND.tagline} Built by {BRAND.team}.
            </p>
          </div>

          <div className="relative animate-fade-up lg:pl-6">
            <HeroSpread />
            {/* On phones the cards sit under the food so the dishes stay visible; from `sm` up they float over it. */}
            <div className="mt-3 grid grid-cols-2 gap-3 sm:contents">
              {spotlight?.nextWindow ? (
                <div className="rounded-card border border-border bg-surface/95 p-3 shadow-showcase backdrop-blur sm:absolute sm:left-6 sm:top-8 sm:max-w-[240px]">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Next pickup window</p>
                  <p className="mt-1 font-semibold leading-tight">{spotlight.name}</p>
                  <p className="mt-0.5 text-sm text-primary">
                    <span className="capitalize">{dayLabel(spotlight.nextWindow.start)}</span>, <WindowWAT start={spotlight.nextWindow.start} end={spotlight.nextWindow.end} />
                  </p>
                  <p className="text-xs text-muted">{spotlight.nextWindow.availableUnits} plates left · live</p>
                </div>
              ) : (
                <div className="hidden sm:block" />
              )}
              <div className="rounded-card border border-border bg-ink p-3 text-white shadow-showcase sm:absolute sm:bottom-6 sm:right-4 sm:w-[200px]">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-white/60">Pickup code</p>
                  <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-ink">Illustration</span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <span aria-hidden className="grid size-12 shrink-0 grid-cols-4 gap-0.5 rounded bg-white p-1">
                    {Array.from({ length: 16 }, (_, i) => (
                      <span key={i} className={`rounded-[1px] ${[0, 1, 3, 4, 6, 9, 10, 12, 13, 15].includes(i) ? "bg-ink" : "bg-white"}`} />
                    ))}
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Ready for pickup</p>
                    <p className="text-xs text-white/70">Single use, expires after your window</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* On the menu today */}
      <section id="students" aria-labelledby="menu-today" className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">On the menu today</p>
              <h2 id="menu-today" className="mt-2 text-3xl font-semibold sm:text-4xl">What campus kitchens are cooking</h2>
              <p className="mt-2 max-w-2xl text-muted">Live dishes, prices and portions left, straight from the published menus. {demo ? "In this build every kitchen and dish is fictional seed data, labelled as such." : ""}</p>
            </div>
            <Link href="/marketplace" className={buttonClass("secondary", "sm")}>
              All menus <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          {dishes.length ? (
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {dishes.slice(0, 6).map(({ item, vendor, leftToday }) => (
                <li key={item.id}>
                  <Link href={`/vendors/${vendor.slug}`} className="group flex h-full gap-4 rounded-card border border-border bg-canvas p-4 transition-shadow hover:shadow-showcase">
                    <DishArt name={item.name} category={item.category} size="lg" />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-display text-lg font-semibold leading-tight">{item.name.replace(/\s*\(demo\)$/i, "")}</p>
                        {vendor.isDemo && <DemoLabel />}
                      </div>
                      <p className="mt-0.5 text-sm text-muted">{vendor.name.replace(/\s*\(demo\)$/i, "")}</p>
                      <p className="mt-auto flex items-center justify-between pt-3 text-sm">
                        <span className="text-lg font-semibold text-primary">
                          <Money kobo={item.priceKobo} />
                        </span>
                        <span className="text-muted">{leftToday === null ? `${item.prepMinutes} min prep` : leftToday <= 0 ? "Sold out today" : `${leftToday} left today`}</span>
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-8 rounded-card border border-dashed border-border p-6 text-sm text-muted">No dishes published yet.</p>
          )}
        </div>
      </section>

      {/* Three steps */}
      <section id="product" aria-labelledby="steps" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">How ordering works</p>
        <h2 id="steps" className="mt-2 text-3xl font-semibold sm:text-4xl">Pick a plate. Pay once. Walk up and collect.</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            { icon: Soup, title: "Pick a plate and a window", body: "Browse menus with live prices and portions. Choose a pickup window that suits your timetable. A 10-minute hold reserves both while you pay." },
            { icon: CreditCard, title: "Pay once, verified", body: "Checkout through the payment provider. The order only turns paid when our server has confirmed the payment itself, never from a redirect or a screenshot." },
            { icon: QrCode, title: "Collect with one scan", body: "When the kitchen marks your order ready you get an alert and a pickup code. Staff scan it once and hand over your food." },
          ].map((s, i) => (
            <li key={s.title} className="relative rounded-card border border-border bg-surface p-6 shadow-card">
              <div className="flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-control bg-primary-soft text-primary">
                  <s.icon className="size-5" aria-hidden />
                </span>
                <span className="font-display text-4xl font-semibold text-accent-dark tabular">0{i + 1}</span>
              </div>
              <p className="mt-5 text-xl font-semibold">{s.title}</p>
              <p className="mt-2 text-sm text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* For kitchens: live preview */}
      <section id="kitchens" aria-labelledby="kitchens-h" className="bg-cocoa text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:py-20">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">For kitchens</p>
            <h2 id="kitchens-h" className="mt-2 text-3xl font-semibold sm:text-4xl">Cook against plates already sold</h2>
            <p className="mt-4 text-white/75">The vendor workspace shows paid portions against unpaid holds for every pickup window, turns them into a batch plan with latest start times, and runs the kitchen board and the pickup scanner. Paid, allocated orders only; nothing is guessed.</p>
            <ul className="mt-6 space-y-3 text-sm text-white/80">
              <li className="flex gap-2">
                <ChefHat className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden /> Kitchen board with preparing and ready, role-checked and versioned.
              </li>
              <li className="flex gap-2">
                <Timer className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden /> Deterministic planner that says exactly which portions cannot be ready in time.
              </li>
              <li className="flex gap-2">
                <BadgeCheck className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden /> Ledger of received money, refunds and exceptions, exportable as CSV.
              </li>
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/for-vendors" className={buttonClass("accent", "lg")}>
                Explore kitchen tools
              </Link>
              <Link href="/auth/sign-in?as=owner" className="inline-flex h-12 items-center px-2 text-sm font-medium text-white/80 hover:text-white">
                Open the demo vendor workspace
              </Link>
            </div>
          </div>
          <KitchenPreview preview={preview} />
        </div>
      </section>

      {/* Feature bento */}
      <section aria-labelledby="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 id="features" className="text-3xl font-semibold sm:text-4xl">Everything between the order and the plate</h2>
        <p className="mt-2 max-w-2xl text-muted">Each tile is a working page in this build, not a mock.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Feature icon={<CalendarClock className="size-5" aria-hidden />} title="Pickup windows that never oversell" body="Capacity per window and per dish, lead times, and holds that expire on the database clock." href="/marketplace" cta="Browse windows" />
          <Feature icon={<ShieldCheck className="size-5" aria-hidden />} title="Verified payments" body="Merchant, reference, amount and currency are checked against the provider. Mismatches and duplicates become support cases, never confirmations." href="/how-it-works#payments" cta="How verification works" />
          <Feature icon={<Scale className="size-5" aria-hidden />} title="Capacity rules kitchens can trust" body="A window cannot shrink below what is already held or paid. Late payments re-acquire capacity or open a case; they never double-sell a plate." href="/how-it-works#capacity" cta="Capacity rules" />
          <Feature icon={<ChefHat className="size-5" aria-hidden />} title="Kitchen board" body="Paid, allocated orders only. Preparing and ready are role-checked and versioned; marking ready issues the pickup code." href="/for-vendors#kitchen" cta="See the board" />
          <Feature icon={<LineChart className="size-5" aria-hidden />} title="Production planner" body="Turns paid demand into batches with latest start times and flags exact shortfalls. No accuracy claims; forecasting is a labelled future option." href="#planner" cta="Try the planner" />
          <Feature icon={<BadgeCheck className="size-5" aria-hidden />} title="Reconciliation" body="Received money, refunds and exceptions per kitchen, exportable as CSV, with a support queue for every anomaly." href="/for-vendors#reconciliation" cta="Reconciliation" />
        </div>
      </section>

      {/* Marketplace showcase */}
      <section aria-labelledby="market" className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="market" className="text-3xl font-semibold sm:text-4xl">Kitchens taking pre-orders</h2>
              <p className="mt-2 max-w-2xl text-muted">Published kitchens with transparent prices and live window availability. {demo ? "Everything here is seeded demo data and labelled." : "Real pilot kitchens are shown without labels; demo tenants never appear in pilot mode."}</p>
            </div>
            <Link href="/marketplace" className={buttonClass("secondary", "sm")}>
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
            <p className="mt-8 rounded-card border border-dashed border-border p-6 text-sm text-muted">No kitchens published yet.</p>
          )}
        </div>
      </section>

      {/* Planner showcase */}
      <section id="planner" aria-labelledby="planner-h" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="planner-h" className="text-3xl font-semibold sm:text-4xl">Production planner</h2>
          <Badge tone="info">Illustrative scenario, computed live</Badge>
        </div>
        <p className="mt-2 max-w-2xl text-muted">Move the sliders. The same deterministic algorithm that powers the vendor workspace places batches as late as possible before each deadline and says exactly which portions cannot be ready, instead of inventing a new pickup promise.</p>
        <div className="mt-8">
          <PlannerPlayground />
        </div>
      </section>

      {/* Evidence */}
      <section aria-labelledby="evidence" className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 id="evidence" className="text-3xl font-semibold sm:text-4xl">Why connect ordering, cooking and collection</h2>
          <p className="mt-2 max-w-2xl text-muted">These are external studies and local reporting, not claims about {BRAND.name}&apos;s impact. We cite them to explain the problem.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <EvidenceCard title="Students wait and guess" body="Queues, sell-outs and uncertain opening times make lunch between lectures a gamble. Paying ahead only helps if the kitchen is actually told what to cook, and when." source="Local validation interviews planned; see docs/RESEARCH.md §7" />
            <EvidenceCard title="Kitchens over- and under-produce" body="A 2019 study of a university campus in Qatar identified overproduction as the main driver of food waste at its sampled outlets (≈329 kg/day across those sites)." source="Abdelaal, McKay & Mackey, Waste Management 98 (2019)" href="https://doi.org/10.1016/j.wasman.2019.08.007" />
            <EvidenceCard title="Pre-orders go uncollected" body="A three-year study of 946 canteen users in Italy suggested that pre-ordering can increase uncollected meals. Booking is not consumption; collection has to be tracked." source="Migliavada, Ricci & Torri, Appetite 163 (2021)" href="https://doi.org/10.1016/j.appet.2021.105203" />
          </div>
          <p className="mt-4 text-sm text-muted">
            Locally, OAU Peeps reported in December 2025 that convocation week disrupted vendor sales and that at least one vendor cut daily quantities to avoid waste.{" "}
            <a className="text-primary underline" href="https://www.oaupeeps.org/2025/12/reporters-diary-campus-food-vendors.html" rel="noreferrer" target="_blank">
              Read the report
            </a>
            .
          </p>
        </div>
      </section>

      {/* Intelligence honesty */}
      <section aria-labelledby="intel" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 id="intel" className="text-3xl font-semibold sm:text-4xl">Intelligence you can audit</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <Card className="p-5">
            <p className="font-semibold">Deterministic recommendations (live)</p>
            <p className="mt-2 text-sm text-muted">Earliest-deadline batching on explicit station lanes. Every recommendation lists the orders behind it and the exact minutes of shortfall when infeasible.</p>
          </Card>
          <Card className="p-5">
            <p className="font-semibold">Risk alerts (live)</p>
            <p className="mt-2 text-sm text-muted">Paid-but-unallocated, amount mismatch, duplicate payment, no-show and fulfilment exceptions each open a case with an owner and an audit trail.</p>
          </Card>
          <Card className="p-5">
            <p className="font-semibold">Forecasting and AI copilots (not enabled)</p>
            <p className="mt-2 text-sm text-muted">Walk-in forecasting needs recorded history; a Gemini copilot would be read-only and grounded. Neither is switched on in this build, and no accuracy is claimed.</p>
          </Card>
        </div>
      </section>

      {/* Trust + measurement plan */}
      <section aria-labelledby="trust" className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 id="trust" className="text-3xl font-semibold sm:text-4xl">Trust, support and what we will measure</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Card className="p-5">
              <p className="font-semibold">Safety properties, tested</p>
              <ul className="mt-2 space-y-1.5 text-sm text-muted">
                <li>Concurrent holds for the last plate: exactly one succeeds (real PostgreSQL tests).</li>
                <li>Duplicate provider events: one ledger entry, one allocation.</li>
                <li>Two scans of one code: one handover, the second rejected.</li>
                <li>Cross-kitchen scans and cross-student order reads are denied.</li>
              </ul>
              <p className="mt-3 text-xs text-muted">Test report and commands: docs/test-report.md. No uptime, compliance or &ldquo;bank-grade&rdquo; claims are made.</p>
            </Card>
            <Card className="p-5">
              <p className="font-semibold">Pilot measurement plan (no results yet)</p>
              <ul className="mt-2 space-y-1.5 text-sm text-muted">
                <li>Completed, independently verified orders excluding demo data.</li>
                <li>Ready-on-time rate against the promised window.</li>
                <li>Measured pickup wait from recorded arrival to handover.</li>
                <li>Prepared vs sold vs leftover portions per dish and day.</li>
              </ul>
              <p className="mt-3 text-xs text-muted">A pilot has not run. When it does, consented, redacted results replace this plan; until then nothing here is a claim.</p>
            </Card>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h2 id="faq" className="text-3xl font-semibold sm:text-4xl">Questions</h2>
        <div className="mt-6 divide-y divide-border">
          {[
            ["How does pickup work?", "After the kitchen marks your order ready you get an in-app alert and a pickup code (QR and a 10-character manual code). Staff validate it, see a short preview, and confirm the handover. The code is single-use, signed and expires after your window plus a grace period; you can refresh it any time."],
            ["Are there fees?", "The platform fee is currently ₦0 and is shown as a separate line so it can never be hidden in a price. Kitchens set their own dish prices."],
            ["What if I pay but the window fills up first?", "Your money is recorded as received. If capacity is still available we re-reserve it automatically; otherwise a paid-unallocated case opens and the kitchen or support offers an alternative window (with your consent) or a refund. The order is never silently dropped."],
            ["Why does my order say “Checking payment”?", "Because we only mark an order paid after the server has confirmed it with the provider. Returning from checkout or uploading a receipt does not count. The check usually completes within seconds."],
            ["Can I cancel?", "Unpaid reservations cancel immediately. Paid orders can request cancellation before preparation starts; the kitchen's disclosed policy applies and refunds are recorded only when confirmed with evidence."],
            ["How do kitchens join?", "Sign up, request onboarding from your account page, and an administrator approves the merchant and payment account before anything can be published. Menus, windows, staff roles and policies are configured by the kitchen."],
            ["What data do you keep?", "Name, email, orders, payment references (never card details) and pickup events. Pickup codes contain no personal data. See the privacy page for retention and contact."],
          ].map(([q, a]) => (
            <details key={q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                {q}
                <span aria-hidden className="text-muted transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2 text-sm text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="grain relative overflow-hidden rounded-showcase bg-primary px-6 py-12 text-white shadow-showcase sm:px-12">
          <div className="relative z-10 max-w-xl">
            <h2 className="text-3xl font-semibold sm:text-4xl">Lunch sorted before the lecture ends.</h2>
            <p className="mt-2 text-white/85">Reserve a plate and a window, pay once, and collect with a single scan. Kitchens cook against what is already sold.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/marketplace" className={buttonClass("accent", "lg")}>
                Browse menus
              </Link>
              <Link href="/auth/sign-up" className={buttonClass("secondary", "lg")}>
                Create an account
              </Link>
            </div>
          </div>
          <div className="pointer-events-none absolute -right-6 -top-8 hidden w-[320px] opacity-90 md:block" aria-hidden>
            <HeroSpread />
          </div>
        </div>
      </section>
    </>
  );
}

function EvidenceCard({ title, body, source, href }: { title: string; body: string; source: string; href?: string }) {
  return (
    <Card className="p-5">
      <p className="font-semibold">{title}</p>
      <p className="mt-2 text-sm text-muted">{body}</p>
      <p className="mt-3 text-xs text-muted">
        Source:{" "}
        {href ? (
          <a href={href} className="text-primary underline" target="_blank" rel="noreferrer">
            {source}
          </a>
        ) : (
          source
        )}
      </p>
    </Card>
  );
}

function Feature({ icon, title, body, href, cta }: { icon: React.ReactNode; title: string; body: string; href: string; cta: string }) {
  return (
    <Card className="flex flex-col p-5">
      <span className="grid size-10 place-items-center rounded-control bg-primary-soft text-primary">{icon}</span>
      <p className="mt-4 font-semibold">{title}</p>
      <p className="mt-1 flex-1 text-sm text-muted">{body}</p>
      <Link href={href} className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
        {cta} <ArrowRight className="size-4" aria-hidden />
      </Link>
    </Card>
  );
}

function KitchenPreview({ preview }: { preview: Awaited<ReturnType<typeof landingData>>["preview"] }) {
  if (!preview) {
    return (
      <div className="rounded-showcase border border-white/15 bg-white/5 p-6">
        <p className="text-sm font-semibold">Vendor dashboard preview</p>
        <p className="mt-2 text-sm text-white/70">Seed the demo tenant to see paid demand, the next deadline and the batch plan here, computed from real seeded orders.</p>
      </div>
    );
  }
  const { vendor, overview, plan } = preview;
  const next = overview.nextDeadlines[0];
  return (
    <div className="relative" aria-label="Vendor dashboard preview">
      <div className="rounded-showcase border border-border bg-surface p-5 text-ink shadow-showcase">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">Vendor overview · today</p>
            <p className="font-semibold">{vendor.name}</p>
          </div>
          {vendor.isDemo && <DemoLabel>Demo data</DemoLabel>}
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
          <div className="rounded-control bg-primary-soft p-3">
            <dt className="text-xs text-muted">Paid plates</dt>
            <dd className="text-2xl font-semibold tabular text-primary">{overview.paidOpen.portions}</dd>
          </div>
          <div className="rounded-control bg-surface-2 p-3">
            <dt className="text-xs text-muted">Unpaid holds</dt>
            <dd className="text-2xl font-semibold tabular">{overview.liveHolds.portions}</dd>
          </div>
          <div className="rounded-control bg-surface-2 p-3">
            <dt className="text-xs text-muted">Verified today</dt>
            <dd className="text-lg font-semibold">
              <Money kobo={overview.verifiedGrossTodayKobo} />
            </dd>
          </div>
        </dl>
        {next && (
          <p className="mt-4 text-sm text-muted">
            Next deadline: <span className="font-medium text-ink">{next.publicReference}</span>, {next.portions} plate(s) at <TimeWAT iso={next.promisedStart} />
          </p>
        )}
      </div>
      {plan && (
        <div className="-mt-6 ml-6 rounded-showcase border border-white/10 bg-ink p-5 text-white shadow-showcase sm:ml-12">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wide text-white/60">Production plan</p>
            <Badge tone={plan.summary.feasible ? "success" : "warning"}>{plan.summary.feasible ? "Feasible" : `${plan.summary.atRiskPortions} at risk`}</Badge>
          </div>
          <ul className="mt-3 space-y-2 text-sm">
            {plan.batches.slice(0, 3).map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 rounded-control bg-white/10 px-3 py-2">
                <span className="inline-flex items-center gap-2">
                  <DishArt name={b.itemName} size="sm" className="size-8 rounded-lg" />
                  {b.quantity} × {b.itemName.replace(/\s*\(demo\)$/i, "")}
                </span>
                <span className="tabular text-white/70">
                  <TimeWAT iso={new Date(b.startAt)} /> → <TimeWAT iso={new Date(b.endAt)} />
                </span>
              </li>
            ))}
            {plan.batches.length === 0 && (
              <li className="text-white/70">
                {plan.summary.atRiskPortions > 0
                  ? `Nothing can start now: ${plan.summary.atRiskPortions} paid plate(s) are past their window, so the planner lists them as at risk instead of inventing a new pickup time.`
                  : "No paid demand for this day yet."}
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
