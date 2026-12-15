import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUp } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { modeCopy } from "@/lib/mode-copy";
import { ModeFootnote } from "@/components/mode-badges";
import { Wordmark } from "./site-nav";

const columns = [
  {
    title: "Product",
    links: [
      { href: "/marketplace", label: "Menus" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/for-vendors", label: "For kitchens" },
      { href: "/for-vendors#planner", label: "Production planner" },
    ],
  },
  {
    title: "Payments",
    links: [
      { href: "/how-it-works#payments", label: "How payments work" },
      { href: "/how-it-works#capacity", label: "Why nothing is oversold" },
      { href: "/how-it-works#trust", label: "Trust and safety" },
    ],
  },
  {
    title: "Support",
    links: [
      { href: "/help", label: "Help & FAQ" },
      { href: "/help#order-issues", label: "Problem with an order" },
      { href: "/help#vendors", label: "Vendor onboarding" },
      { href: "/feedback", label: "Give feedback" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

/**
 * Dark footer: a sign-up box (the email goes to account creation, prefilled; there is no mailing list), the brand
 * with the payment provider, four link groups, and a bottom line with "Back to top". Novac is named only as the
 * checkout Cadenro uses, with its test mode stated while it runs in test mode. A page that ends with its own sign-up
 * band (marked data-page-cta, as the homepage does) hides the footer's box in CSS, so the two never sit back to back.
 */
export function SiteFooter() {
  const { paymentMode } = modeCopy();
  const novac = paymentMode !== "mock";
  return (
    <footer className="bg-cocoa text-white/70">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div data-footer-signup className="grid gap-6 py-12 md:grid-cols-2 md:items-end md:gap-10">
          <div>
            <h2 className="text-2xl font-semibold text-white sm:text-3xl">
              Skip the lunch queue
            </h2>
            <p className="mt-2 max-w-md">
              Create a free account with your email, reserve a plate and pick it
              up when it is ready.
            </p>
          </div>
          <form
            action="/auth/sign-up"
            method="get"
            className="flex flex-col gap-3 sm:flex-row"
          >
            <label htmlFor="footer-email" className="sr-only">
              Email address
            </label>
            <input
              id="footer-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              maxLength={254}
              placeholder="Enter your email"
              className="h-12 w-full min-w-0 rounded-control border border-white/15 bg-white/5 px-4 text-white placeholder:text-white/45 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            />
            <button
              type="submit"
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-control bg-accent px-6 font-semibold text-ink transition-colors hover:bg-accent-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Get started <ArrowRight className="size-4" aria-hidden />
            </button>
          </form>
        </div>

        <div className="grid gap-10 border-t border-white/10 py-12 md:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div>
            <Wordmark light />
            <p className="mt-4 max-w-xs">
              {BRAND.tagline} Campus food, ordered ahead and collected on time.
              Built by {BRAND.team} for the GDG OAU Builders Jam 2026.
            </p>
            <Link
              href="/project"
              className="mt-3 inline-block text-sm text-white/70 underline-offset-4 transition-colors hover:text-white hover:underline"
            >
              Why we built Cadenro ↗
            </Link>
            {novac && (
              <p className="mt-5 flex flex-wrap items-center gap-2 text-sm">
                Payments by
                <span className="inline-flex items-center rounded-full bg-white px-3 py-1.5">
                  <Image
                    src="/logos/novac.svg"
                    alt="Novac"
                    width={67}
                    height={12}
                    className="h-3 w-auto"
                  />
                </span>
              </p>
            )}
            <p className="mt-3 max-w-xs text-xs text-white/55">
              Built with Next.js, React, TypeScript, Tailwind CSS and
              PostgreSQL. Hosted on Vercel.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:contents">
            {columns.map((c) => (
              <nav key={c.title} aria-label={c.title}>
                <p className="font-semibold text-white">{c.title}</p>
                <ul className="mt-4 space-y-3 text-sm">
                  {c.links.map((l) => (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        className="inline-block transition-[padding,color] duration-300 ease-out hover:pl-1.5 hover:text-white motion-reduce:hover:pl-0"
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center gap-4 border-t border-white/10 py-8 text-center text-sm sm:flex-row sm:justify-between sm:text-left">
          {/* A div, not a p: the footnote is its own paragraph, and a p inside a p is invalid HTML (the browser splits it and hydration fails). */}
          <div>
            <p>© 2026 {BRAND.name}. Built by {BRAND.team}.</p>
            <p className="mt-1 text-xs text-white/50">
              Prices in Nigerian naira · Times in West Africa Time
            </p>
            <ModeFootnote className="mt-1 text-xs text-white/50" />
          </div>
          <a
            href="#top"
            className="inline-flex items-center gap-1.5 rounded-control px-2 py-1 hover:text-white"
          >
            Back to top <ArrowUp className="size-4" aria-hidden />
          </a>
        </div>
      </div>
    </footer>
  );
}
