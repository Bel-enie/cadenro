import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  Button,
  Card,
  DateWAT,
  EmptyState,
  Money,
  StateBadge,
  Stat,
  WindowWAT,
} from "@/components/ui";
import { requireContext } from "@/lib/session";
import { requestTime } from "@/lib/time";
import { maybeRunJobs } from "@/modules/jobs";
import { listStudentOrders, studentSummary } from "@/modules/orders";
import { sortActiveOrders } from "@/modules/orders/upcoming";

export const metadata: Metadata = { title: "Home" };

export default async function StudentHome() {
  const ctx = await requireContext("/app");
  await maybeRunJobs();
  const [active, summary] = await Promise.all([
    listStudentOrders(ctx.user.id, "active", 10),
    studentSummary(ctx.user.id),
  ]);
  const ranked = sortActiveOrders(active, requestTime());
  const next = ranked[0];
  const others = ranked.slice(1);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">Welcome back</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {ctx.user.displayName.split(" ")[0]}
          </h1>
        </div>
        <Button href="/app/marketplace">
          Find a meal <ArrowRight className="size-4" aria-hidden />
        </Button>
      </div>

      <section aria-labelledby="upcoming">
        <h2 id="upcoming" className="text-lg font-semibold">
          Upcoming pickup
        </h2>
        {next ? (
          <Card className="mt-3 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{next.vendor.name}</p>
                <p className="text-sm text-muted">
                  <DateWAT iso={next.promisedStart} />,{" "}
                  <WindowWAT
                    start={next.promisedStart}
                    end={next.promisedEnd}
                  />
                </p>
                <p className="mt-1 text-sm text-muted">
                  {next.vendor.locationText}
                </p>
              </div>
              <StateBadge display={next.display} />
            </div>
            <p className="mt-3 text-sm text-muted">
              {next.display.description}
            </p>
            <ul className="mt-3 text-sm">
              {next.items.map((i) => (
                <li key={i.id}>
                  {i.quantity} × {i.name}
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                href={
                  next.canCheckout
                    ? `/app/checkout/${next.id}`
                    : `/app/orders/${next.id}`
                }
                size="sm"
              >
                {next.canCheckout
                  ? "Continue to payment"
                  : next.hasPickupCode
                    ? "Show pickup code"
                    : "View order"}
              </Button>
            </div>
          </Card>
        ) : (
          <div className="mt-3">
            <EmptyState
              title="Nothing reserved yet"
              body="Pick a vendor, choose a pickup window, and pay ahead. Your meal will be waiting."
              action={
                <Button href="/app/marketplace">Browse the marketplace</Button>
              }
            />
          </div>
        )}
      </section>

      <section aria-labelledby="summary" className="grid gap-3 sm:grid-cols-3">
        <h2 id="summary" className="sr-only">
          Your summary
        </h2>
        <Stat label="Active orders" value={summary.activeOrders} />
        <Stat label="Completed pickups" value={summary.completedOrders} />
        <Stat
          label="Verified spend"
          value={<Money kobo={summary.spentKobo} />}
          hint={
            summary.refundedKobo !== "0" ? (
              <>
                Refunded: <Money kobo={summary.refundedKobo} />
              </>
            ) : undefined
          }
        />
      </section>

      {others.length > 0 && (
        <section aria-labelledby="others">
          <div className="flex items-center justify-between">
            <h2 id="others" className="text-lg font-semibold">
              Other active orders
            </h2>
            <Link href="/app/orders" className="text-sm text-primary underline">
              All orders
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-border rounded-card border border-border bg-surface">
            {others.map((o) => (
              <li
                key={o.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">{o.vendor.name}</p>
                  <p className="text-muted">
                    <DateWAT iso={o.promisedStart} />,{" "}
                    <WindowWAT start={o.promisedStart} end={o.promisedEnd} />
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StateBadge display={o.display} />
                  <Link
                    href={`/app/orders/${o.id}`}
                    className="text-primary underline"
                  >
                    Open
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
