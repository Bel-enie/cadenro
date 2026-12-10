import type { Metadata } from "next";
import Link from "next/link";
import { Card, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "How it works" };

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">How it works</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">From a tap to a tray, with every step verified</h1>
      <p className="mt-3 max-w-2xl text-muted">Cadenro connects three things that are usually disconnected on campus: what students have actually paid for, what the kitchen should cook and when, and who collects what. Below is exactly what happens, including the unhappy paths.</p>

      <section className="mt-12" aria-labelledby="student-flow">
        <h2 id="student-flow" className="text-2xl font-semibold tracking-tight">
          For students
        </h2>
        <ol className="mt-4 space-y-3">
          {[
            ["Browse", "Published vendors show meals, naira prices, prep times and the pickup windows that still have room. Demo vendors are labelled as fictional."],
            ["Reserve", "Choose one vendor, add meals, pick a window. Reserving creates a 10-minute hold on both the portions and the window capacity. If two people race for the last portion, exactly one gets it."],
            ["Pay", "Checkout opens with the payment provider. The total is quoted by our server from current prices, with the platform fee (currently ₦0) shown as its own line."],
            ["Verification", "Returning from checkout only triggers a check. Our server asks the provider whether the exact reference, amount, currency and merchant match. Until then the order says \"Checking payment\"."],
            ["Paid", "On success the hold converts to a firm allocation and the kitchen sees it. If the hold had already expired, we try to re-reserve; if the window filled up, a case opens and you are offered an alternative or a refund. Your money is never silently lost."],
            ["Ready", "When the kitchen marks your order ready you get an in-app alert and a pickup code (QR plus a 10-character manual code). It contains no personal data and works once."],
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
          Payment verification, in detail
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card className="p-5">
            <p className="font-semibold">What counts as paid</p>
            <p className="mt-1 text-sm text-muted">A payment attempt is marked verified only when our server confirms it with the provider and the merchant account, reference, amount and currency all match the order. Browser redirects, screenshots and unsigned webhooks never change an order on their own; at most they prompt a server-side check.</p>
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
            <p className="font-semibold">Current integration status</p>
            <p className="mt-1 text-sm text-muted">This build runs a clearly labelled mock provider for demonstrations. The adapter boundary is ready for the official Novac contract; until that contract and sandbox credentials are verified, live and sandbox modes are refused at startup. We do not pretend otherwise.</p>
          </Card>
        </div>
      </section>

      <section id="capacity" className="mt-12 scroll-mt-24" aria-labelledby="capacity-h">
        <h2 id="capacity-h" className="text-2xl font-semibold tracking-tight">
          Capacity rules
        </h2>
        <ul className="mt-4 space-y-2 text-sm text-muted">
          <li className="rounded-card border border-border bg-surface p-4">Each pickup window has a unit capacity and each meal has a daily portion budget. A reservation must fit both, atomically, in a single database transaction with locks taken in a fixed order.</li>
          <li className="rounded-card border border-border bg-surface p-4">Holds expire on the database clock, not a browser timer. An expired hold is released exactly once; a late payment then tries to re-acquire capacity or opens a paid-unallocated case.</li>
          <li className="rounded-card border border-border bg-surface p-4">Vendors can lower a window&apos;s capacity only down to what is already held or paid. Orders close a configurable number of minutes before a window starts.</li>
          <li className="rounded-card border border-border bg-surface p-4">Unpaid holds and paid allocations are counted separately everywhere, so the kitchen never cooks against an estimate by mistake.</li>
        </ul>
      </section>

      <section className="mt-12" aria-labelledby="vendor-flow">
        <h2 id="vendor-flow" className="text-2xl font-semibold tracking-tight">
          For vendors
        </h2>
        <p className="mt-3 text-muted">Paid demand appears on the kitchen board and in the production planner as batches with latest safe start times. Kitchen staff mark preparing and ready; pickup staff scan codes; owners reconcile a ledger of every verified kobo. Read the vendor page for the full tour.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/for-vendors" className={buttonClass("primary")}>
            Vendor tools
          </Link>
          <Link href="/#planner" className={buttonClass("secondary")}>
            Try the planner
          </Link>
        </div>
      </section>
    </div>
  );
}
