import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  LifeBuoy,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { CategoryTiles, categoryTiles } from "@/components/category-tiles";
import { Squiggle } from "@/components/flourish";
import Image from "next/image";
import { PlateTile } from "@/components/plate-tile";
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
import { listPublishedVendors } from "@/modules/catalog";
import { featuredFirst, todaysDishes } from "@/modules/catalog/dishes";
import { listStudentOrders, studentSummary } from "@/modules/orders";
import { sortActiveOrders } from "@/modules/orders/upcoming";

export const metadata: Metadata = { title: "Home" };

export default async function StudentHome() {
  const ctx = await requireContext("/app");
  await maybeRunJobs();
  const [active, summary, vendors] = await Promise.all([
    listStudentOrders(ctx.user.id, "active", 10),
    studentSummary(ctx.user.id),
    listPublishedVendors().catch(() => []),
  ]);
  const dishes = await todaysDishes(featuredFirst(vendors), 4);
  const tiles = categoryTiles(vendors, "", (c) =>
    c ? `/app/marketplace?c=${encodeURIComponent(c)}` : "/app/marketplace",
  );
  const ranked = sortActiveOrders(active, requestTime());
  const next = ranked[0];
  const others = ranked.slice(1);
  return (
    <div className="space-y-10">
      <section
        aria-labelledby="hello"
        className="relative isolate overflow-hidden rounded-[28px] border border-border bg-ink text-white"
      >
        <Image
          src="/images/hero/jollof-moi-moi-zobo.webp"
          alt=""
          fill
          priority
          sizes="(min-width: 1280px) 1216px, 100vw"
          className="-z-20 object-cover object-[68%_50%] lg:object-[72%_50%]"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(24_14_8/0.5)_0%,rgb(24_14_8/0.72)_100%)] md:bg-[linear-gradient(90deg,rgb(24_14_8/0.84)_0%,rgb(24_14_8/0.6)_38%,rgb(24_14_8/0.12)_66%,rgb(24_14_8/0)_82%)]"
        />
        <div className="flex min-h-[300px] items-center px-5 py-9 sm:min-h-[360px] sm:px-8 sm:py-11">
          <div className="max-w-xl [text-shadow:0_1px_14px_rgb(0_0_0/0.35)]">
            <p className="text-sm font-medium text-white/85">
              Welcome back, {ctx.user.displayName.split(" ")[0]}
            </p>
            <h1
              id="hello"
              className="mt-2 text-balance font-display text-[2.1rem] font-semibold leading-[1.05] tracking-tight sm:text-5xl"
            >
              What are you{" "}
              <span className="text-accent">hungry for</span> today?
            </h1>
            <p className="mt-4 max-w-md text-white/85">
              Pick a plate and a pickup time, pay once, then walk up and
              collect.
            </p>
            <div className="mt-6">
              <Button
                href="/app/marketplace"
                size="lg"
                className="rounded-full px-6"
              >
                Find a meal <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="upcoming">
        <SectionHeading id="upcoming">Upcoming pickup</SectionHeading>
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

      {tiles.length > 1 && (
        <section aria-labelledby="browse">
          <SectionHeading
            id="browse"
            action={
              <Link
                href="/app/marketplace"
                className="text-sm font-medium text-primary hover:underline"
              >
                View all
              </Link>
            }
          >
            Browse by category
          </SectionHeading>
          <div className="mt-3">
            <CategoryTiles tiles={tiles} label="Food categories" />
          </div>
        </section>
      )}

      {dishes.length > 0 && (
        <section aria-labelledby="today">
          <SectionHeading
            id="today"
            action={
              <Link
                href="/app/marketplace"
                className="text-sm font-medium text-primary hover:underline"
              >
                All menus
              </Link>
            }
          >
            On the menu today
          </SectionHeading>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {dishes.slice(0, 8).map((d) => (
              <li key={d.item.id}>
                <PlateTile dish={d} href={`/app/vendors/${d.vendor.slug}`} />
              </li>
            ))}
          </ul>
        </section>
      )}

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

      <section
        aria-label="What Cadenro promises"
        className="grid gap-4 rounded-[22px] border border-success/15 bg-success-bg/70 px-5 py-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {PROMISES.map((p) => (
          <div key={p.title} className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-success">
              <p.icon className="size-5" aria-hidden />
            </span>
            <div className="text-sm">
              <p className="font-semibold">
                {p.href ? (
                  <Link href={p.href} className="hover:underline">
                    {p.title}
                  </Link>
                ) : (
                  p.title
                )}
              </p>
              <p className="text-muted">{p.body}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

const PROMISES = [
  {
    icon: ShieldCheck,
    title: "Paid means confirmed",
    body: "We check every payment with the provider",
    href: null,
  },
  {
    icon: CalendarClock,
    title: "Plate and time held",
    body: "Both are reserved while you pay",
    href: null,
  },
  {
    icon: QrCode,
    title: "One code, one handover",
    body: "Staff scan it once at the counter",
    href: null,
  },
  {
    icon: LifeBuoy,
    title: "Help when it goes wrong",
    body: "Refunds, problems and questions",
    href: "/help",
  },
];

function SectionHeading({
  id,
  children,
  action,
}: {
  id: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-3">
      <h2
        id={id}
        className="flex items-center gap-2 text-lg font-semibold sm:text-xl"
      >
        {children}
        <Squiggle className="mt-1 hidden h-2.5 w-10 text-accent-dark sm:block" />
      </h2>
      {action}
    </div>
  );
}
