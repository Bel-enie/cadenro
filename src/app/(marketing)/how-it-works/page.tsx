import type { Metadata } from "next";
import Link from "next/link";
import { Card, buttonClass } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { config } from "@/lib/config";

export const metadata: Metadata = { title: "How it works", alternates: { canonical: "/how-it-works" } };

export default function HowItWorksPage() {
  const mode = config().PAYMENT_MODE;
  const paymentStatus =
    mode === "novac_sandbox"
      ? "Checkout runs on Novac's test environment with test cards, so no real money is charged. Every payment is confirmed with Novac on the server before an order counts as paid. Live payments stay switched off until the merchant account and permissions are confirmed."
      : mode === "novac_live"
        ? "Payments are real and processed by Novac. Every payment is confirmed with Novac on the server before an order counts as paid."
        : "Payments run through Cadenro's built-in simulator, so no money moves. The same checkout runs on Novac when Novac payments are switched on.";
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">How it works</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">From a tap to a tray, with every step confirmed</h1>
      <p className="mt-3 max-w-2xl text-muted">Cadenro connects three things that are usually disconnected on campus: what students have actually paid for, what the kitchen should cook and when, and who collects what. This page spells out every step, including what happens when something goes wrong.</p>

      <section className="mt-12" aria-labelledby="student-flow">
        <h2 id="student-flow" className="text-2xl font-semibold tracking-tight">
          For students
        </h2>
        <ol className="mt-4 space-y-3">
          {[
            ["Browse", "Published kitchens show meals, naira prices, prep times and the pickup times that still have room."],
            ["Reserve", "Choose one kitchen, add meals, pick a pickup time. Reserving holds both the portions and the pickup slot for 10 minutes. If two people race for the last portion, exactly one gets it."],
            ["Pay", "Checkout opens with the payment provider. The total is quoted by our server from current prices, with the platform fee (currently ₦0) shown as its own line."],
            ["Confirmation", "Returning from checkout only triggers a check. Our server asks the provider whether the exact reference, amount, currency and merchant match. Until then the order says \"Checking payment\"."],
            ["Paid", "On success the hold becomes a firm reservation and the kitchen sees it. If the hold had already expired, we try to re-reserve; if the pickup time filled up, a support case opens and you are offered an alternative or a refund. Your money is never silently lost."],
            ["Ready", "When the kitchen marks your order ready you get an alert and a pickup code (QR plus a short manual code). It contains no personal data and works once."],
            ["Collect", "Staff validate the code, see a short preview, and confirm the handover. Both of you then see \"Collected\" with the time."],
          ].map(([t, b], i) => (
            <li key={t} className="flex gap-4 rounded-card border border-border bg-surface p-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-white tabular">{i + 1}</span>
              <div>
                <p className="font-semibold">{t}</p>
                <p className="mt-1 text-sm text-muted">{b}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="payments" className="mt-12 scroll-mt-24" aria-labelledby="payments-h">
        <h2 id="payments-h" className="text-2xl font-semibold tracking-tight">
          Payment confirmation, in detail
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card className="p-5">
            <p className="font-semibold">What counts as paid</p>
            <p className="mt-1 text-sm text-muted">A payment is marked confirmed only when our server checks it with the provider and the merchant account, reference, amount and currency all match the order. Browser redirects, screenshots and unsigned webhooks never change an order on their own; at most they prompt a server-side check.</p>
          </Card>
          <Card className="p-5">
            <p className="font-semibold">What happens on mismatch</p>
            <p className="mt-1 text-sm text-muted">Wrong amount: the money is recorded as unmatched and a case opens; the order stays unpaid. Paid twice: the second payment is recorded as excess with its own case for refund. Paid to a different merchant: quarantined for support. Duplicate provider events: one ledger entry, never two.</p>
          </Card>
          <Card className="p-5">
            <p className="font-semibold">Provider problems</p>
            <p className="mt-1 text-sm text-muted">If the provider is unreachable you see a clear message and nothing is reserved twice. If a response is lost, the attempt is kept in an uncertain state and re-checked with backoff until it resolves; it is never guessed.</p>
          </Card>
          <Card className="p-5">
            <p className="font-semibold">Current payment status</p>
            <p className="mt-1 text-sm text-muted">{paymentStatus}</p>
          </Card>
        </div>
      </section>

      <section id="capacity" className="mt-12 scroll-mt-24" aria-labelledby="capacity-h">
        <h2 id="capacity-h" className="text-2xl font-semibold tracking-tight">
          Why nothing is oversold
        </h2>
        <ul className="mt-4 space-y-2 text-sm text-muted">
          <li className="rounded-card border border-border bg-surface p-4">Each pickup time has a limit and each meal has a daily portion budget. A reservation must fit both at once, inside a single database transaction.</li>
          <li className="rounded-card border border-border bg-surface p-4">Holds expire on the database clock, not a browser timer. An expired hold is released exactly once; a late payment then tries to re-reserve or opens a support case.</li>
          <li className="rounded-card border border-border bg-surface p-4">Kitchens can lower a pickup time&apos;s limit only down to what is already held or paid. Orders close a set number of minutes before a pickup time starts.</li>
          <li className="rounded-card border border-border bg-surface p-4">Unpaid holds and paid reservations are counted separately everywhere, so the kitchen never cooks against an estimate by mistake.</li>
        </ul>
      </section>

      <section className="mt-12" aria-labelledby="vendor-flow">
        <h2 id="vendor-flow" className="text-2xl font-semibold tracking-tight">
          For kitchens
        </h2>
        <p className="mt-3 text-muted">Paid demand appears on the kitchen board and in the planner as batches with the latest safe start times. Kitchen staff mark preparing and ready; pickup staff scan codes; owners reconcile a ledger of every confirmed kobo.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/for-vendors" className={buttonClass("primary")}>
            Kitchen tools
          </Link>
          <Link href="/for-vendors#planner" className={buttonClass("secondary")}>
            Try the planner
          </Link>
        </div>
      </section>

      <section id="why" className="mt-12 scroll-mt-24" aria-labelledby="why-h">
        <h2 id="why-h" className="text-2xl font-semibold tracking-tight">
          Why connect ordering, cooking and collection
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">These are external studies and local reporting, not claims about {BRAND.name}&apos;s impact. We cite them to explain the problem.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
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
      </section>

      <section id="trust" className="mt-12 scroll-mt-24" aria-labelledby="trust-h">
        <h2 id="trust-h" className="text-2xl font-semibold tracking-tight">
          What we test, and what we will measure
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card className="p-5">
            <p className="font-semibold">Safety properties, tested</p>
            <ul className="mt-2 space-y-1.5 text-sm text-muted">
              <li>Two people racing for the last plate: exactly one succeeds (tested on real PostgreSQL).</li>
              <li>Duplicate provider events: one ledger entry, one reservation.</li>
              <li>Two scans of one code: one handover, the second rejected.</li>
              <li>Cross-kitchen scans and cross-student order reads are denied.</li>
            </ul>
            <p className="mt-3 text-xs text-muted">Test report and commands: docs/test-report.md in the repository. No uptime, compliance or &ldquo;bank-grade&rdquo; claims are made.</p>
          </Card>
          <Card className="p-5">
            <p className="font-semibold">Pilot measurement plan (no results yet)</p>
            <ul className="mt-2 space-y-1.5 text-sm text-muted">
              <li>Completed, independently confirmed orders, excluding test orders.</li>
              <li>Ready-on-time rate against the promised pickup time.</li>
              <li>Measured pickup wait from recorded arrival to handover.</li>
              <li>Prepared vs sold vs leftover portions per dish and day.</li>
            </ul>
            <p className="mt-3 text-xs text-muted">A pilot has not run. When it does, consented, redacted results replace this plan; until then nothing here is a claim.</p>
          </Card>
        </div>
      </section>
    </div>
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
