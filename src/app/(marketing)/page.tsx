import Link from "next/link";
import { ArrowRight, BadgeCheck, CalendarClock, ChefHat, LineChart, QrCode, Scale, ShieldCheck } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { config } from "@/lib/config";
import { localDateWAT } from "@/lib/time";
import { vendorOverview } from "@/modules/analytics";
import { listPublishedVendors } from "@/modules/catalog";
import { getPlan } from "@/modules/planning";
import { one } from "@/lib/db";
import { PlannerPlayground } from "@/components/marketing/planner-playground";
import { VendorCard } from "@/components/marketing/vendor-card";
import { Badge, Card, DemoLabel, buttonClass, Money, TimeWAT } from "@/components/ui";

export const dynamic = "force-dynamic";

async function heroPreview() {
  const vendors = await listPublishedVendors().catch(() => []);
  const v = vendors[0];
  if (!v) return { vendors, preview: null };
  const today = localDateWAT();
  const day = await one<{ id: string; local_date: string }>("select id, local_date::text from service_days where vendor_id = $1 and local_date >= $2::date order by local_date limit 1", [v.id, today]).catch(() => undefined);
  const [overview, planView] = await Promise.all([vendorOverview(v.id, day?.local_date ?? today, config().DATA_MODE).catch(() => null), day ? getPlan(v.id, day.id).catch(() => null) : null]);
  return { vendors, preview: overview ? { vendor: v, overview, plan: planView?.plan ?? null } : null };
}

export default async function LandingPage() {
  const { vendors, preview } = await heroPreview();
  const demo = config().DATA_MODE === "demo";

  return (
    <>
      {/* Availability strip */}
      <section aria-label="Availability" className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-sm sm:px-6">
          {vendors.length ? (
            <>
              <span className="font-medium">
                {vendors.length} {demo ? "demo " : ""}vendor{vendors.length === 1 ? "" : "s"} taking pre-orders
              </span>
              {vendors.filter((x) => x.nextWindow).slice(0, 3).map((x) => (
                <span key={x.id} className="text-muted">
                  {x.name}: next window <TimeWAT iso={x.nextWindow!.start} /> ({x.nextWindow!.availableUnits} portions left)
                </span>
              ))}
              {demo && <DemoLabel>Seeded demo data</DemoLabel>}
            </>
          ) : (
            <span className="text-muted">No vendors are published yet. Explore the sample campus menu once the demo tenant is seeded (<code className="font-mono text-xs">npm run db:seed</code>).</span>
          )}
        </div>
      </section>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
        <div className="animate-fade-up">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Campus commerce operating system</p>
          <h1 className="mt-3 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">{BRAND.tagline}</h1>
          <p className="mt-5 max-w-xl text-lg text-muted">Order ahead. Cook against demand. Collect without guesswork. {BRAND.name} turns independently verified student payments into reserved portions, a pickup window, a kitchen plan and a single-use handover code.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/marketplace" className={buttonClass("primary", "lg")}>
              Find a meal <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href="/for-vendors" className={buttonClass("secondary", "lg")}>
              Explore vendor tools
            </Link>
          </div>
          <ul className="mt-8 grid gap-3 text-sm text-muted sm:grid-cols-3">
            <li className="flex gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> Paid means verified with the provider, never a redirect or screenshot.
            </li>
            <li className="flex gap-2">
              <CalendarClock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> Portions and pickup windows are reserved atomically; nothing is oversold.
            </li>
            <li className="flex gap-2">
              <QrCode className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> One signed, expiring code per order; redeemed exactly once.
            </li>
          </ul>
        </div>
        <HeroPreview preview={preview} />
      </section>

      {/* Evidence */}
      <section aria-labelledby="evidence" className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 id="evidence" className="text-2xl font-semibold tracking-tight sm:text-3xl">A real coordination problem, documented</h2>
          <p className="mt-2 max-w-2xl text-muted">These are external studies and local reporting, not claims about {BRAND.name}&apos;s impact. We cite them to explain why demand, preparation and collection need to be connected.</p>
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

      {/* Core loop */}
      <section id="product" aria-labelledby="loop" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 id="loop" className="text-2xl font-semibold tracking-tight sm:text-3xl">How a payment becomes a preparation obligation</h2>
        <p className="mt-2 max-w-2xl text-muted">Seven stages, each with its own state and audit trail. Money received, capacity allocated, food prepared and refunds are tracked separately, so nothing is silently lost.</p>
        <ol className="mt-8 grid gap-3 md:grid-cols-7">
          {[
            ["Discover", "Browse published menus, prices and pickup windows."],
            ["Reserve", "A 10-minute hold locks portions and window capacity."],
            ["Pay", "Checkout through the payment provider."],
            ["Verify", "The server confirms the payment independently."],
            ["Plan", "Paid demand becomes batches with latest start times."],
            ["Prepare", "Kitchen marks preparing, then ready; the student is alerted."],
            ["Collect", "Staff validate a single-use code; both sides see collected."],
          ].map(([title, body], i) => (
            <li key={title} className="relative rounded-card border border-border bg-surface p-4">
              <span className="grid size-7 place-items-center rounded-full bg-primary text-xs font-semibold text-white tabular">{i + 1}</span>
              <p className="mt-3 font-semibold">{title}</p>
              <p className="mt-1 text-sm text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Feature bento */}
      <section aria-labelledby="features" className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 id="features" className="text-2xl font-semibold tracking-tight sm:text-3xl">Operational features, each one a real page</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <Feature icon={<CalendarClock className="size-5" aria-hidden />} title="Smart pickup windows" body="Capacity per window and per meal, lead times, atomic holds that expire on the database clock." href="/marketplace" cta="Browse windows" />
            <Feature icon={<ShieldCheck className="size-5" aria-hidden />} title="Verified payments" body="Merchant, reference, amount and currency are checked against the provider. Mismatches and duplicates become cases, never confirmations." href="/how-it-works#payments" cta="How verification works" />
            <Feature icon={<Scale className="size-5" aria-hidden />} title="Capacity-aware scheduling" body="A vendor cannot reduce a window below what is already held or paid. Late payments re-acquire capacity or open a case; they never double-sell." href="/how-it-works#capacity" cta="Capacity rules" />
            <Feature icon={<ChefHat className="size-5" aria-hidden />} title="Kitchen board" body="Paid, allocated orders only. Start and ready actions are role-checked and versioned; marking ready issues the pickup code." href="/for-vendors#kitchen" cta="See the board" />
            <Feature icon={<LineChart className="size-5" aria-hidden />} title="Demand intelligence" body="A deterministic planner turns paid demand into batches and flags exact shortfalls. No model accuracy claims; forecasting is a labelled future option." href="#planner" cta="Try the planner" />
            <Feature icon={<BadgeCheck className="size-5" aria-hidden />} title="Reconciliation" body="A ledger of received money, refunds and exceptions per vendor, exportable as CSV, with a support queue for every anomaly." href="/for-vendors#reconciliation" cta="Reconciliation" />
          </div>
        </div>
      </section>

      {/* Marketplace showcase */}
      <section id="students" aria-labelledby="market" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="market" className="text-2xl font-semibold tracking-tight sm:text-3xl">Marketplace</h2>
            <p className="mt-2 max-w-2xl text-muted">Published vendors with transparent prices and live window availability. {demo ? "Everything here is seeded demo data and labelled." : "Real pilot vendors are shown without labels; demo tenants never appear in pilot mode."}</p>
          </div>
          <Link href="/marketplace" className={buttonClass("secondary", "sm")}>
            Open marketplace <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        {vendors.length ? (
          <ul className="mt-8 grid gap-4 md:grid-cols-2">
            {vendors.slice(0, 2).map((v) => (
              <VendorCard key={v.id} v={v} />
            ))}
          </ul>
        ) : (
          <p className="mt-8 rounded-card border border-dashed border-border p-6 text-sm text-muted">No vendors published yet.</p>
        )}
      </section>

      {/* Planner showcase */}
      <section id="planner" aria-labelledby="planner-h" className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="planner-h" className="text-2xl font-semibold tracking-tight sm:text-3xl">Production planner</h2>
            <Badge tone="info">Illustrative scenario, computed live</Badge>
          </div>
          <p className="mt-2 max-w-2xl text-muted">Move the sliders. The same deterministic algorithm that powers the vendor workspace places batches as late as possible before each deadline and says exactly which portions cannot be ready, instead of inventing a new pickup promise.</p>
          <div className="mt-8">
            <PlannerPlayground />
          </div>
        </div>
      </section>

      {/* Intelligence honesty */}
      <section aria-labelledby="intel" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 id="intel" className="text-2xl font-semibold tracking-tight sm:text-3xl">Intelligence you can audit</h2>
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

      {/* Split journeys */}
      <section aria-labelledby="journeys" className="border-y border-border bg-surface">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:px-6 md:grid-cols-2">
          <h2 id="journeys" className="sr-only">
            Student and vendor journeys
          </h2>
          <Card className="p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">For students</p>
            <h3 className="mt-2 text-xl font-semibold">Pay once, collect on time</h3>
            <ul className="mt-4 space-y-2 text-sm text-muted">
              <li>Itemised naira total and pickup window before you pay.</li>
              <li>&ldquo;Checking payment&rdquo; until the server has confirmed it; no fake success screens.</li>
              <li>Ready alert, pickup QR or manual code, and a receipt trail you can show support.</li>
            </ul>
            <Link href="/marketplace" className={buttonClass("primary", "md", "mt-6")}>
              Find a meal
            </Link>
          </Card>
          <Card className="p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">For vendors</p>
            <h3 className="mt-2 text-xl font-semibold">Cook against committed demand</h3>
            <ul className="mt-4 space-y-2 text-sm text-muted">
              <li>Paid portions versus unpaid holds, by window, in real time.</li>
              <li>A batch plan with latest start times and explicit infeasibility.</li>
              <li>Kitchen board, scanner, ledger and cases, with roles for owner, kitchen and pickup staff.</li>
            </ul>
            <Link href="/for-vendors" className={buttonClass("secondary", "md", "mt-6")}>
              Explore vendor tools
            </Link>
          </Card>
        </div>
      </section>

      {/* Trust + measurement plan */}
      <section aria-labelledby="trust" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 id="trust" className="text-2xl font-semibold tracking-tight sm:text-3xl">Trust, support and what we will measure</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Card className="p-5">
            <p className="font-semibold">Safety properties, tested</p>
            <ul className="mt-2 space-y-1.5 text-sm text-muted">
              <li>Concurrent holds for the last portion: exactly one succeeds (real PostgreSQL tests).</li>
              <li>Duplicate provider events: one ledger entry, one allocation.</li>
              <li>Two scans of one code: one handover, the second rejected.</li>
              <li>Cross-vendor scans and cross-student order reads are denied.</li>
            </ul>
            <p className="mt-3 text-xs text-muted">Test report and commands: docs/test-report.md. No uptime, compliance or &ldquo;bank-grade&rdquo; claims are made.</p>
          </Card>
          <Card className="p-5">
            <p className="font-semibold">Pilot measurement plan (no results yet)</p>
            <ul className="mt-2 space-y-1.5 text-sm text-muted">
              <li>Completed, independently verified orders excluding demo data.</li>
              <li>Ready-on-time rate against the promised window.</li>
              <li>Measured pickup wait from recorded arrival to handover.</li>
              <li>Prepared vs sold vs leftover portions per item and day.</li>
            </ul>
            <p className="mt-3 text-xs text-muted">A pilot has not run. When it does, consented, redacted results replace this plan; until then nothing here is a claim.</p>
          </Card>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq" className="border-t border-border bg-surface">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <h2 id="faq" className="text-2xl font-semibold tracking-tight sm:text-3xl">Questions</h2>
          <div className="mt-6 divide-y divide-border">
            {[
              ["How does pickup work?", "After the kitchen marks your order ready you get an in-app alert and a pickup code (QR and a 10-character manual code). Staff validate it, see a short preview, and confirm the handover. The code is single-use, signed and expires after your window plus a grace period; you can refresh it any time."],
              ["Are there fees?", "The platform fee is currently ₦0 and is shown as a separate line so it can never be hidden in a price. Vendors set their own meal prices."],
              ["What if I pay but the window fills up first?", "Your money is recorded as received. If capacity is still available we re-reserve it automatically; otherwise a paid-unallocated case opens and the vendor or support offers an alternative window (with your consent) or a refund. The order is never silently dropped."],
              ["Why does my order say “Checking payment”?", "Because we only mark an order paid after the server has confirmed it with the provider. Returning from checkout or uploading a receipt does not count. The check usually completes within seconds."],
              ["Can I cancel?", "Unpaid reservations cancel immediately. Paid orders can request cancellation before preparation starts; the vendor's disclosed policy applies and refunds are recorded only when confirmed with evidence."],
              ["How do vendors join?", "Sign up, request onboarding from the vendor page, and an administrator approves the merchant and payment account before anything can be published. Menus, windows, staff roles and policies are configured by the vendor."],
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
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="rounded-showcase bg-primary px-6 py-12 text-white shadow-showcase sm:px-12">
          <h2 className="text-3xl font-semibold tracking-tight">Ready when the kitchen is.</h2>
          <p className="mt-2 max-w-xl text-white/80">Students reserve and pay ahead; kitchens cook against what is already sold; handover takes one scan.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/marketplace" className={buttonClass("accent", "lg")}>
              Find a meal
            </Link>
            <Link href="/auth/sign-up" className={buttonClass("secondary", "lg")}>
              Create an account
            </Link>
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

function HeroPreview({ preview }: { preview: Awaited<ReturnType<typeof heroPreview>>["preview"] }) {
  if (!preview) {
    return (
      <div className="rounded-showcase border border-border bg-surface p-6 shadow-showcase">
        <p className="text-sm font-semibold">Vendor dashboard preview</p>
        <p className="mt-2 text-sm text-muted">Seed the demo tenant to see paid demand, the next deadline and the batch plan here, computed from real seeded orders.</p>
      </div>
    );
  }
  const { vendor, overview, plan } = preview;
  const next = overview.nextDeadlines[0];
  return (
    <div className="relative animate-fade-up" aria-label="Vendor dashboard preview">
      <div className="rounded-showcase border border-border bg-surface p-5 shadow-showcase">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">Vendor overview</p>
            <p className="font-semibold">{vendor.name}</p>
          </div>
          {vendor.isDemo && <DemoLabel>Demo data</DemoLabel>}
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
          <div className="rounded-control bg-surface-2 p-3">
            <dt className="text-xs text-muted">Paid portions</dt>
            <dd className="text-2xl font-semibold tabular">{overview.paidOpen.portions}</dd>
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
            Next deadline: <span className="font-medium text-ink">{next.publicReference}</span>, {next.portions} portion(s) at <TimeWAT iso={next.promisedStart} />
          </p>
        )}
      </div>
      {plan && (
        <div className="-mt-6 ml-6 rounded-showcase border border-border bg-ink p-5 text-white shadow-showcase sm:ml-12">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wide text-white/60">Production plan</p>
            <Badge tone={plan.summary.feasible ? "success" : "warning"}>{plan.summary.feasible ? "Feasible" : `${plan.summary.atRiskPortions} at risk`}</Badge>
          </div>
          <ul className="mt-3 space-y-2 text-sm">
            {plan.batches.slice(0, 3).map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 rounded-control bg-white/10 px-3 py-2">
                <span>
                  {b.quantity} × {b.itemName}
                </span>
                <span className="tabular text-white/70">
                  <TimeWAT iso={new Date(b.startAt)} /> → <TimeWAT iso={new Date(b.endAt)} />
                </span>
              </li>
            ))}
            {plan.batches.length === 0 && <li className="text-white/70">No paid demand for this day yet.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
