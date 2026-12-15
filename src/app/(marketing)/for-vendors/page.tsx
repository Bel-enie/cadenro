import type { Metadata } from "next";
import Link from "next/link";
import { Banknote, ChefHat, QrCode, ShieldCheck, Workflow } from "lucide-react";
import { PlannerPlayground } from "@/components/marketing/planner-playground";
import { Badge, Card, buttonClass } from "@/components/ui";
import { config } from "@/lib/config";
import { currentContext } from "@/lib/session";

export const metadata: Metadata = { title: "For kitchens", alternates: { canonical: "/for-vendors" } };

export default async function ForVendorsPage() {
  const ctx = await currentContext().catch(() => null);
  const isVendor = !!ctx && ctx.memberships.length > 0;
  // Name Novac only when checkout really runs on it (test or live), not with the built-in simulator.
  const novac = config().PAYMENT_MODE !== "mock";
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
        For kitchens
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
        Cook against plates already sold, not a guess
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Cadenro gives a campus kitchen the three numbers that matter before
        service starts: how many portions are paid for, by when, and whether the
        kitchen can make it. Then it handles the handover.
        {novac &&
          " A plate counts as paid only after Cadenro has verified its payment with Novac, so the kitchen never cooks for a payment that did not go through."}
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {isVendor ? (
          <Link href="/vendor" className={buttonClass("primary", "lg")}>
            Open your workspace
          </Link>
        ) : (
          <Link
            href={
              ctx
                ? "/app/settings#vendor"
                : "/auth/sign-up?next=%2Fapp%2Fsettings%23vendor"
            }
            className={buttonClass("primary", "lg")}
          >
            Request onboarding
          </Link>
        )}
        <Link href="#planner" className={buttonClass("secondary", "lg")}>
          Try the planner
        </Link>
      </div>

      <section
        className="mt-12 grid gap-4 md:grid-cols-2"
        aria-label="Kitchen tools"
      >
        <Card className="p-5">
          <ChefHat className="size-6 text-primary" aria-hidden />
          <h2 id="kitchen" className="mt-3 scroll-mt-24 text-lg font-semibold">
            Kitchen board
          </h2>
          <p className="mt-1 text-sm text-muted">
            Three columns: paid and waiting, preparing, ready.{" "}
            {novac
              ? "Only reserved orders whose Novac payment Cadenro has verified appear."
              : "Only confirmed, reserved orders appear."} Two staff cannot apply the same step twice.
            Marking ready issues the student&apos;s pickup code and sends the
            alert.
          </p>
        </Card>
        <Card className="p-5">
          <Workflow className="size-6 text-primary" aria-hidden />
          <h2 className="mt-3 text-lg font-semibold">Planner</h2>
          <p className="mt-1 text-sm text-muted">
            Groups {novac ? "demand verified with Novac" : "paid demand"} into
            batches per meal, schedules them as late as
            is safe on your stations with a packing buffer, and lists exactly
            which portions cannot be ready in time, with the minutes of
            shortfall. Approve a plan; if demand changes, the approval goes
            stale instead of silently updating.
          </p>
        </Card>
        <Card className="p-5">
          <QrCode className="size-6 text-primary" aria-hidden />
          <h2 className="mt-3 text-lg font-semibold">Pickup scanner</h2>
          <p className="mt-1 text-sm text-muted">
            Camera scan where the browser supports it, manual code everywhere.
            Preview before confirm. A code works once, expires after the pickup
            time plus a grace period, and is rejected at another kitchen&apos;s
            counter.
          </p>
        </Card>
        <Card className="p-5">
          <Banknote className="size-6 text-primary" aria-hidden />
          <h2
            id="reconciliation"
            className="mt-3 scroll-mt-24 text-lg font-semibold"
          >
            Money
          </h2>
          <p className="mt-1 text-sm text-muted">
            A ledger of{" "}
            {novac ? "payments verified with Novac" : "confirmed payments"},
            excess, unmatched amounts and
            confirmed refunds, exportable as CSV. Payouts are not automated and
            no money is held in a wallet; the ledger is what you reconcile
            against your provider statement.
          </p>
        </Card>
        <Card className="p-5 md:col-span-2">
          <ShieldCheck className="size-6 text-primary" aria-hidden />
          <h2 className="mt-3 text-lg font-semibold">
            Roles, pickup times and menus
          </h2>
          <p className="mt-1 text-sm text-muted">
            Owner, manager, kitchen and pickup roles. Service days generate
            pickup times and per-meal portion budgets; a limit can never drop
            below what is already held or paid. Menu edits version the item so
            nobody is charged a price they did not see; existing orders keep
            their snapshot.
          </p>
        </Card>
      </section>

      <section
        id="planner"
        className="mt-14 scroll-mt-24"
        aria-labelledby="planner-h"
      >
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="planner-h" className="text-2xl font-semibold tracking-tight">
            Try the planner
          </h2>
          <Badge tone="info">
            Illustrative scenario, recomputed as you edit
          </Badge>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Move the sliders. This is the same planner the kitchen workspace uses:
          it schedules batches as late as is safe before each pickup time and
          says exactly which portions cannot be ready, instead of inventing a
          new promise.
        </p>
        <div className="mt-6">
          <PlannerPlayground />
        </div>
      </section>

      <section
        id="intelligence"
        className="mt-14 scroll-mt-24"
        aria-labelledby="intel-h"
      >
        <h2 id="intel-h" className="text-2xl font-semibold tracking-tight">
          Intelligence you can check
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <Card className="p-5">
            <p className="font-semibold">Batch recommendations (live)</p>
            <p className="mt-2 text-sm text-muted">
              Earliest deadline first, on your real stations. Every
              recommendation lists the orders behind it and the exact minutes of
              shortfall when something cannot be done.
            </p>
          </Card>
          <Card className="p-5">
            <p className="font-semibold">Risk alerts (live)</p>
            <p className="mt-2 text-sm text-muted">
              Paid but unreserved, amount mismatch, duplicate payment, no-show
              and fulfilment exceptions each open a case with an owner and an
              audit trail.
            </p>
          </Card>
          <Card className="p-5">
            <p className="font-semibold">
              Forecasting and AI assistant (not yet)
            </p>
            <p className="mt-2 text-sm text-muted">
              Walk-in forecasting needs recorded history, and an AI assistant
              would be read-only and grounded in your data. Neither is switched
              on yet, and no accuracy is claimed.
            </p>
          </Card>
        </div>
      </section>

      <section className="mt-14" aria-labelledby="onboarding">
        <h2 id="onboarding" className="text-2xl font-semibold tracking-tight">
          Onboarding
        </h2>
        <ol className="mt-4 grid gap-3 md:grid-cols-4">
          {[
            [
              "Request",
              "Create an account and submit your kitchen's name and location.",
            ],
            [
              "Set up",
              "Add meals, stations, pickup times and staff while the request is pending.",
            ],
            [
              "Approval",
              "An administrator approves the kitchen and links the payment account that confirmed payments must match.",
            ],
            ["Publish", "Switch on publishing. Students see you in the menus."],
          ].map(([t, b], i) => (
            <li
              key={t}
              className="rounded-card border border-border bg-surface p-4"
            >
              <span className="text-xs font-semibold text-primary tabular">
                Step {i + 1}
              </span>
              <p className="mt-1 font-semibold">{t}</p>
              <p className="mt-1 text-sm text-muted">{b}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-muted">
          Pilot terms, fees and payout arrangements are agreed in writing before
          any real-money sales. See the pilot terms page. No merchant
          partnerships are claimed on this site.
        </p>
      </section>
    </div>
  );
}
