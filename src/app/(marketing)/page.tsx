import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { CountUp, Reveal } from "@/components/motion";
import {
  ArrowRight,
  ChefHat,
  CreditCard,
  FileText,
  MessagesSquare,
  QrCode,
  Soup,
  Timer,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import { config } from "@/lib/config";
import { hasActionablePlan, kitchenExample } from "@/lib/kitchen-example";
import { localDateWAT, requestTime } from "@/lib/time";
import { vendorOverview } from "@/modules/analytics";
import { listPublishedVendors } from "@/modules/catalog";
import { cleanName, featuredFirst, todaysDishes } from "@/modules/catalog/dishes";
import { publicFeedback, type PublicQuote } from "@/modules/feedback";
import { getPlan } from "@/modules/planning";
import type { Plan } from "@/modules/planning/planner";
import { one } from "@/lib/db";
import { DishArt, HeroSpread } from "@/components/food-art";
import { CTA_PHOTO } from "@/lib/food-photos";

/** The owner's banners (supplied 2026-12-11), shown in turn behind the hero; see docs/photo-requests.md. */
const HERO_SLIDES = [
  { src: "/images/hero/jollof-moi-moi-zobo.webp", alt: "Jollof rice with grilled chicken and fried plantain, moi moi in its leaf, pepper sauce and a glass of zobo" },
  { src: "/images/hero/pounded-yam-egusi.webp", alt: "Pounded yam with egusi soup and assorted meat, beside a bowl of vegetables" },
  { src: "/images/hero/seafood-jollof.webp", alt: "Jollof rice with grilled prawns, calamari and lime, with fried plantain and pepper sauce" },
  { src: "/images/hero/jollof-chicken-plantain.webp", alt: "Jollof rice with grilled chicken, fried plantain and a fresh salad" },
];
import { BrandFilm } from "@/components/marketing/brand-film";
import { TesterQuote } from "@/components/feedback/tester-quote";
import { EcosystemMarquee } from "@/components/marketing/ecosystem-marquee";
import { HeroCarousel } from "@/components/marketing/hero-carousel";
import { VendorCard } from "@/components/marketing/vendor-card";
import { PaperSeam } from "@/components/paper-edge";
import { PlateTile } from "@/components/plate-tile";
import { Badge, buttonClass, Money, TimeWAT } from "@/components/ui";

export const dynamic = "force-dynamic";

/** Feedback answers the team chose to show (with the author's consent); none, and no section, if the database cannot be reached. */
async function testerQuotes(): Promise<PublicQuote[]> {
  try {
    return (await publicFeedback(4)).quotes;
  } catch {
    return [];
  }
}

async function landingData() {
  const vendors = featuredFirst(await listPublishedVendors().catch(() => []));
  const dishes = await todaysDishes(vendors);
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

/** The homepage shows this many kitchens; the rest are one click away on /marketplace. */
const HOME_KITCHENS = 3;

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

const clean = cleanName;

/** Steps and FAQ name Novac only when checkout really runs on it (test or live), not with the built-in simulator. */
const steps = (mock: boolean) => [
  {
    icon: Soup,
    title: "Choose a plate and a pickup time",
    body: "Browse today’s menus and pick the window that suits your timetable. Both are held for you while you pay.",
  },
  {
    icon: CreditCard,
    title: "Pay once. We confirm it.",
    body: mock
      ? "Checkout opens the payment simulator while Cadenro runs with simulated payments. Your order turns paid only after Cadenro has confirmed the payment itself."
      : "Checkout runs on Novac. Your order turns paid only after Cadenro has confirmed the payment with Novac itself, never from the redirect alone.",
  },
  {
    icon: QrCode,
    title: "Collect with one scan",
    body: "When your food is ready you get an alert and a pickup code. Staff scan it once and hand over your plate.",
  },
];

const faq = (mock: boolean): Array<[string, string]> => [
  [
    "How does pickup work?",
    "When the kitchen marks your order ready you get an alert and a pickup code, as a QR and a short manual code. Staff scan it once at the counter. It works a single time and expires after your pickup window.",
  ],
  [
    "How do I pay?",
    mock
      ? "With simulated payments, checkout opens Cadenro's payment simulator and no money moves. With payments switched on, checkout runs on Novac, and an order counts as paid only after Cadenro has checked the payment with Novac."
      : "Checkout runs on Novac, Cadenro's payment provider. While Cadenro is in test mode it uses Novac's test environment with test cards, so no real money is charged. Either way, an order counts as paid only after Cadenro has checked the payment with Novac.",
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
    "Can a kitchen cater my event?",
    "Yes. Send the kitchen an enquiry with the date and the number of guests, talk it through in the conversation, and the kitchen sends a quotation it has checked against its cooking plan. Accept it and pay; the booking is confirmed only after Cadenro has verified the payment, and you collect with one pickup code.",
  ],
  [
    "How do kitchens join?",
    "Create an account and request onboarding. An administrator approves the kitchen and its payment account before anything is published.",
  ],
];

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function LandingPage() {
  const [{ vendors, dishes, preview }, quotes] = await Promise.all([landingData(), testerQuotes()]);
  // The film's phone shows a real published jollof (name, price, prep time) so it matches the marketplace.
  const jollof =
    dishes.find((d) => /^jollof rice & chicken$/i.test(cleanName(d.item.name))) ??
    dishes.find((d) => /jollof/i.test(d.item.name) && cleanName(d.item.name).length <= 24);
  const filmDish = jollof
    ? { name: cleanName(jollof.item.name), priceKobo: jollof.item.priceKobo, prepMinutes: jollof.item.prepMinutes }
    : undefined;
  const mock = config().PAYMENT_MODE === "mock";
  const openNow = vendors.filter((x) => x.nextWindow && !x.salesPaused);
  const spotlight = openNow[0] ?? vendors[0];

  return (
    <>
      {/* Hero: the owner's photos crossfade behind still words, one main action. */}
      <section className="relative isolate overflow-hidden bg-ink text-white">
        <HeroCarousel
          slides={HERO_SLIDES}
          seconds={6}
          className="absolute inset-0 -z-10"
          overlayClassName="bg-[linear-gradient(180deg,rgb(24_14_8/0.42)_0%,rgb(24_14_8/0.66)_100%)] lg:bg-[linear-gradient(90deg,rgb(24_14_8/0.82)_0%,rgb(24_14_8/0.62)_34%,rgb(24_14_8/0.18)_60%,rgb(24_14_8/0)_78%)]"
        />
        <div className="relative mx-auto flex min-h-[560px] max-w-6xl items-center px-4 pb-24 pt-12 sm:px-6 lg:min-h-[640px]">
          <div className="max-w-xl">
            <p className="anim-slide-down inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-accent ring-1 ring-white/15 backdrop-blur-sm">
              <LogoMark solid className="size-3.5" />{" "}
              {BRAND.tagline.replace(/\.$/, "")}
            </p>
            <h1 className="anim-zoom-in mt-5 text-[2.35rem] font-semibold leading-[1.06] text-white [--anim-delay:100ms] [text-shadow:0_2px_18px_rgb(0_0_0/0.3)] sm:text-5xl lg:text-[3.6rem]">
              <span className="block">Order ahead.</span>
              <span className="block text-accent">Cook smarter.</span>
              <span className="block">Skip the queue.</span>
            </h1>
            <p className="anim-fade-up mt-6 max-w-md text-base text-white/90 [--anim-delay:350ms] [text-shadow:0_1px_12px_rgb(0_0_0/0.35)] sm:text-lg">
              Connecting students and campus kitchens through intelligent
              ordering, production planning and seamless collection.
            </p>
            <div className="anim-fade-up mt-8 flex flex-wrap items-center gap-2 [--anim-delay:500ms]">
              <Link
                href="/marketplace"
                className={buttonClass("primary", "lg", "rounded-full px-6")}
              >
                Browse meals{" "}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/for-vendors"
                className="inline-flex h-12 items-center rounded-full px-4 text-sm font-semibold text-white/90 underline-offset-4 transition-colors hover:bg-white/10 hover:underline"
              >
                For kitchens
              </Link>
            </div>
          </div>
        </div>
      </section>
      <PaperSeam direction="up" className="text-surface" />
      {openNow.length > 0 && spotlight?.nextWindow && (
        <section aria-label="Live on Cadenro" className="bg-surface">
          <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 lg:pt-12">
            <div className="grid overflow-hidden rounded-[22px] shadow-showcase sm:grid-cols-3">
              {[
                {
                  label: "Kitchens taking pre-orders",
                  value: openNow.length,
                  icon: ChefHat,
                  tone: "bg-primary text-white",
                  delay: "[--anim-delay:100ms]",
                },
                {
                  label: "Dishes on today's menus",
                  // Every dish of every kitchen taking orders, not just the featured ones shown below.
                  value: openNow.reduce((n, v) => n + v.itemCount, 0),
                  icon: Soup,
                  tone: "bg-accent-soft text-ink",
                  delay: "[--anim-delay:300ms]",
                },
                {
                  label: "Plates left for the next pickup",
                  value: spotlight.nextWindow.availableUnits,
                  icon: Timer,
                  tone: "bg-cocoa text-white",
                  delay: "[--anim-delay:600ms]",
                },
              ].map((s) => (
                <div
                  key={s.label}
                  className={`anim-slide-up flex items-center gap-4 px-6 py-6 sm:justify-center ${s.tone} ${s.delay}`}
                >
                  <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-white/95 text-primary">
                    <s.icon className="size-6" aria-hidden />
                  </span>
                  <div>
                    <p className="text-sm font-semibold opacity-85">
                      {s.label}
                    </p>
                    <p className="font-display text-4xl font-semibold leading-tight tabular">
                      <CountUp value={s.value} fromLoad />
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <EcosystemMarquee part="supporters" />

      {/* On the menu today */}
      <section
        id="menu"
        aria-labelledby="menu-today"
        className="scroll-mt-20 bg-canvas"
      >
        <Reveal effect="fade-up">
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
                  Live prices and portions from each kitchen&apos;s published
                  menu. Add a plate, then choose your pickup time.
                </p>
              </div>
              <Link
                href="/marketplace"
                className={buttonClass("secondary", "sm", "rounded-full")}
              >
                All menus <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            {dishes.length ? (
              <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
                {dishes.slice(0, 6).map((d, i) => (
                  <Reveal
                    as="li"
                    key={d.item.id}
                    effect="zoom-in"
                    delay={100 + (i % 3) * 200}
                  >
                    <PlateTile
                      dish={d}
                      href={`/vendors/${d.vendor.slug}`}
                      tone="accent"
                    />
                  </Reveal>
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
        <Reveal effect="fade-up">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:py-20">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                How it works
              </p>
              <h2
                id="how-h"
                className="mt-2 max-w-xl text-3xl font-semibold sm:text-4xl"
              >
                Pick a plate. Pay once. Walk up and collect.
              </h2>
              <ol className="mt-8 space-y-6">
                {steps(mock).map((s, i) => (
                  <Reveal
                    as="li"
                    key={s.title}
                    effect="slide-up"
                    delay={[100, 300, 600][i] ?? 600}
                    className="flex gap-4"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary font-display text-base font-semibold text-white tabular">
                      {i + 1}
                    </span>
                    <div>
                      <p className="text-lg font-semibold">{s.title}</p>
                      <p className="mt-1 text-muted">{s.body}</p>
                    </div>
                  </Reveal>
                ))}
              </ol>
              <p className="mt-8 text-sm text-muted">
                Changed your mind? Unpaid reservations cancel instantly, and
                paid orders can be cancelled before cooking starts.{" "}
                <Link
                  href="/how-it-works"
                  className="font-medium text-primary hover:underline"
                >
                  Every step in detail
                </Link>
              </p>
            </div>
            <Reveal effect="zoom-in" delay={200}>
              <BrandFilm dish={filmDish} />
            </Reveal>
          </div>
        </Reveal>
      </section>

      <PaperSeam direction="up" className="text-cocoa" seed={23} />
      {/* For kitchens */}
      <section
        id="kitchens"
        aria-labelledby="kitchens-h"
        className="scroll-mt-20 bg-cocoa text-white"
      >
        <Reveal effect="fade-up">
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
                  href="/for-vendors#planner"
                  className={buttonClass("accent", "lg")}
                >
                  Try the planner
                </Link>
                <Link
                  href="/auth/sign-in?as=owner"
                  className="inline-flex h-12 items-center px-2 text-sm font-medium text-white/80 hover:text-white"
                >
                  See the kitchen workspace
                </Link>
              </div>
            </div>
            <Reveal effect="zoom-in" delay={200}>
              <KitchenPreview preview={preview} mock={mock} />
            </Reveal>
          </div>
        </Reveal>
      </section>

      <PaperSeam direction="down" className="text-cocoa" seed={37} />
      {/* Kitchens taking pre-orders */}
      <section
        aria-labelledby="market"
        className="border-b border-border bg-surface"
      >
        <Reveal effect="fade-up">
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
                {vendors.length > HOME_KITCHENS
                  ? `See all ${vendors.length} kitchens`
                  : "See all kitchens"}{" "}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            {vendors.length ? (
              <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {vendors.slice(0, HOME_KITCHENS).map((v) => (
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

      {/* Events & catering */}
      <section
        id="events"
        aria-labelledby="events-h"
        className="scroll-mt-20 border-b border-border"
      >
        <Reveal effect="fade-up">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                Events & catering
              </p>
              <h2
                id="events-h"
                className="mt-2 text-3xl font-semibold sm:text-4xl"
              >
                Feeding a crowd? Agree it in one conversation.
              </h2>
              <p className="mt-3 max-w-xl text-muted">
                Departmental dinners, hackathon lunches, birthdays: ask a
                kitchen, settle the menu and price in a quotation, pay once,
                and collect everything with one pickup code.
              </p>
              <Link
                href="/app/events/new"
                className={buttonClass("primary", "md", "mt-6")}
              >
                Send an enquiry <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            <ol className="grid gap-3 sm:grid-cols-3">
              {[
                {
                  icon: MessagesSquare,
                  title: "Enquire",
                  body: "Date, guests and dishes. The kitchen replies in the same thread.",
                },
                {
                  icon: FileText,
                  title: "Quotation",
                  body: "Checked against the kitchen's plan before it is sent. A revision replaces the old one.",
                },
                {
                  icon: QrCode,
                  title: "Pay & collect",
                  body: "Confirmed once Novac's payment is verified. The kitchen cooks it with its other orders.",
                },
              ].map((s) => (
                <li
                  key={s.title}
                  className="rounded-card border border-border bg-surface p-4"
                >
                  <s.icon className="size-5 text-primary" aria-hidden />
                  <p className="mt-3 font-semibold">{s.title}</p>
                  <p className="mt-1 text-sm text-muted">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </Reveal>
      </section>

      {/* What people said: answers chosen from the feedback form, only from people who agreed to be quoted. */}
      {quotes.length > 0 && (
        <section aria-labelledby="said" className="border-b border-border">
          <Reveal effect="fade-up">
            <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 id="said" className="text-3xl font-semibold sm:text-4xl">
                    What people said
                  </h2>
                  <p className="mt-2 max-w-2xl text-muted">
                    From Cadenro&apos;s feedback form. We pick which answers
                    appear, only from people who agreed to be quoted.
                  </p>
                </div>
                <Link
                  href="/project#testers"
                  className={buttonClass("secondary", "sm")}
                >
                  All ratings <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
              <ul className="mt-8 grid gap-4 md:grid-cols-2">
                {quotes.map((q) => (
                  <li key={q.id}>
                    <TesterQuote q={q} />
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </section>
      )}

      {/* FAQ */}
      <section
        aria-labelledby="faq"
        className="mx-auto max-w-3xl px-4 py-16 sm:px-6"
      >
        <Reveal effect="fade-up">
          <h2 id="faq" className="text-3xl font-semibold sm:text-4xl">
            Questions
          </h2>
          <div className="mt-6 divide-y divide-border">
            {faq(mock).map(([q, a]) => (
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

      {/* Final CTA (data-page-cta hides the footer's own sign-up box on this page) */}
      <section data-page-cta className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <Reveal effect="fade-up">
          <div
            className={
              CTA_PHOTO
                ? "relative overflow-hidden rounded-showcase bg-cocoa text-white shadow-showcase md:min-h-[340px]"
                : "grain relative overflow-hidden rounded-showcase bg-primary px-6 py-12 text-white shadow-showcase sm:px-12"
            }
          >
            {CTA_PHOTO && (
              // On phones the plate sits above the words; from md up it fills the right of the band and fades
              // into the dark side, so the text never sits on a busy part of the photo.
              <div className="relative h-56 sm:h-64 md:absolute md:inset-y-0 md:right-0 md:h-auto md:w-[58%]">
                <Image
                  src={CTA_PHOTO.src}
                  alt={CTA_PHOTO.alt}
                  fill
                  sizes="(min-width: 768px) 640px, 100vw"
                  className="object-cover object-[center_52%]"
                />
                <div
                  aria-hidden
                  className="absolute inset-0 bg-[linear-gradient(0deg,#3b2416_0%,rgba(59,36,22,0)_50%)] md:bg-[linear-gradient(90deg,#3b2416_0%,rgba(59,36,22,0.6)_28%,rgba(59,36,22,0)_60%)]"
                />
              </div>
            )}
            <div
              className={
                CTA_PHOTO
                  ? "relative z-10 max-w-xl px-6 pb-10 pt-2 sm:px-12 md:max-w-[48%] md:py-20 lg:max-w-[46%]"
                  : "relative z-10 max-w-xl"
              }
            >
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
                  Browse meals
                </Link>
                <Link
                  href="/auth/sign-up"
                  className={buttonClass("secondary", "lg")}
                >
                  Create an account
                </Link>
              </div>
            </div>
            {!CTA_PHOTO && (
              <div
                className="pointer-events-none absolute -right-6 -top-8 hidden w-[320px] opacity-90 md:block"
                aria-hidden
              >
                <HeroSpread />
              </div>
            )}
          </div>
        </Reveal>
      </section>
    </>
  );
}

type PreviewBatch = {
  id: string;
  itemId: string;
  itemName: string;
  quantity: number;
  startAt: number;
  endAt: number;
  count: number;
};

/**
 * Joins consecutive batches of the same dish into one row (two batches of 12 jollof read "24 × jollof, in 2 batches"),
 * so the preview shows more of the plan instead of repeating a dish. Times run from the first start to the last end.
 */
function groupBatches(
  batches: Array<Omit<PreviewBatch, "count">>,
): PreviewBatch[] {
  const rows: PreviewBatch[] = [];
  for (const b of batches) {
    const last = rows[rows.length - 1];
    if (last && last.itemId === b.itemId) {
      last.quantity += b.quantity;
      last.endAt = b.endAt;
      last.count += 1;
    } else {
      rows.push({ ...b, count: 1 });
    }
  }
  return rows;
}

function KitchenPreview({
  preview,
  mock,
}: {
  preview: Awaited<ReturnType<typeof landingData>>["preview"];
  mock: boolean;
}) {
  // The sample kitchen's real plan when it has something to cook on time; otherwise (in the evening its paid
  // plates are past their pickup times) a labelled example run through the same planner. Orders are never changed.
  if (preview && hasActionablePlan(preview.plan)) {
    const { vendor, overview, plan } = preview;
    const next = overview.nextDeadlines[0];
    return (
      <PreviewCards
        eyebrow={`Kitchen overview · ${dayLabel(`${overview.localDate}T12:00:00+01:00`)}`}
        title={clean(vendor.name)}
        paidPlates={overview.paidOpen.portions}
        unpaidHolds={overview.liveHolds.portions}
        receivedLabel="Received today"
        receivedKobo={overview.verifiedGrossTodayKobo}
        next={
          next && (
            <>
              Next deadline:{" "}
              <span className="font-medium text-ink">{next.publicReference}</span>
              , {next.portions} {next.portions === 1 ? "plate" : "plates"} at <TimeWAT iso={next.promisedStart} />
            </>
          )
        }
        plan={plan}
      />
    );
  }
  const example = kitchenExample(requestTime());
  return (
    <PreviewCards
      illustrative={
        mock
          ? "Made-up orders, planned by Cadenro's real planner. A kitchen's own dashboard shows its actual orders."
          : "Made-up orders, planned by Cadenro's real planner. In a real kitchen, only payments verified with Novac count as paid plates."
      }
      eyebrow={`Example kitchen · ${example.day}`}
      title="The next service, planned"
      paidPlates={example.paidPlates}
      unpaidHolds={example.unpaidHolds}
      receivedLabel="Received so far"
      receivedKobo={example.receivedKobo}
      next={
        <>
          Next pickup:{" "}
          <span className="font-medium text-ink">
            {example.nextPickup.portions} plates
          </span>{" "}
          at <TimeWAT iso={new Date(example.nextPickup.at)} />
        </>
      }
      plan={example.plan}
    />
  );
}

function PreviewCards({
  illustrative,
  eyebrow,
  title,
  paidPlates,
  unpaidHolds,
  receivedLabel,
  receivedKobo,
  next,
  plan,
}: {
  /** The note under an example plan; its presence also shows the "Illustrative example" badge. */
  illustrative?: string;
  eyebrow: string;
  title: string;
  paidPlates: number;
  unpaidHolds: number;
  receivedLabel: string;
  receivedKobo: string | number;
  next: ReactNode;
  plan: Plan;
}) {
  return (
    <div className="relative" aria-label="Kitchen overview preview">
      <div className="rounded-showcase border border-border bg-surface p-5 text-ink shadow-showcase">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">
              {eyebrow}
            </p>
            <p className="font-semibold">{title}</p>
          </div>
          {illustrative && <Badge>Illustrative example</Badge>}
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
          <div className="rounded-control bg-primary-soft p-3">
            <dt className="text-xs text-muted">Paid plates</dt>
            <dd className="text-2xl font-semibold tabular text-primary">
              <CountUp value={paidPlates} />
            </dd>
          </div>
          <div className="rounded-control bg-surface-2 p-3">
            <dt className="text-xs text-muted">Unpaid holds</dt>
            <dd className="text-2xl font-semibold tabular">{unpaidHolds}</dd>
          </div>
          <div className="rounded-control bg-surface-2 p-3">
            <dt className="text-xs text-muted">{receivedLabel}</dt>
            <dd className="text-lg font-semibold">
              <Money kobo={receivedKobo} />
            </dd>
          </div>
        </dl>
        {next && <p className="mt-4 text-sm text-muted">{next}</p>}
      </div>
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
          {groupBatches(plan.batches).slice(0, 3).map((b) => (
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
                <span>
                  {b.quantity} × {clean(b.itemName)}
                  {b.count > 1 && (
                    <span className="block text-xs text-white/60">
                      in {b.count} batches
                    </span>
                  )}
                </span>
              </span>
              <span className="tabular text-white/70">
                <TimeWAT iso={new Date(b.startAt)} /> →{" "}
                <TimeWAT iso={new Date(b.endAt)} />
              </span>
            </li>
          ))}
        </ul>
        {illustrative && (
          <p className="mt-3 text-xs text-white/55">{illustrative}</p>
        )}
      </div>
    </div>
  );
}
