import Link from "next/link";
import { Menu, Soup } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { buttonClass } from "@/components/ui";
import { CartLink } from "@/components/cart/cart-link";
import { ModeBadges } from "@/components/mode-badges";
import type { SessionContext } from "@/lib/session";
import { homeFor } from "@/lib/session";

const links = [
  { href: "/marketplace", label: "Menus" },
  { href: "/#how", label: "How it works" },
  { href: "/for-vendors", label: "For kitchens" },
  { href: "/help", label: "Help" },
];

export function Wordmark({ className = "", light = false }: { className?: string; light?: boolean }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2 tracking-tight ${light ? "text-white" : "text-ink"} ${className}`} aria-label={`${BRAND.name} home`}>
      <span aria-hidden className="grid size-8 place-items-center rounded-xl bg-primary text-white shadow-card">
        <Soup className="size-[18px]" strokeWidth={2.2} />
      </span>
      <span className="font-display text-[22px] font-semibold leading-none">{BRAND.name}</span>
    </Link>
  );
}

export function SiteNav({ ctx }: { ctx: SessionContext | null }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-canvas/85 backdrop-blur">
      <nav aria-label="Primary" className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Wordmark />
        <ul className="hidden items-center gap-6 text-sm text-muted lg:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="hover:text-ink">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="hidden items-center gap-2 lg:flex">
          <ModeBadges className="mr-1" />
          <CartLink />
          {ctx ? (
            <Link href={homeFor(ctx)} className={buttonClass("secondary", "sm")}>
              Open my workspace
            </Link>
          ) : (
            <Link href="/auth/sign-in" className={buttonClass("ghost", "sm")}>
              Sign in
            </Link>
          )}
          <Link href="/marketplace" className={buttonClass("primary", "sm")}>
            Order food
          </Link>
        </div>
        <details className="relative lg:hidden">
          <summary className={buttonClass("secondary", "sm", "list-none cursor-pointer [&::-webkit-details-marker]:hidden")} aria-label="Open menu">
            <Menu className="size-4" aria-hidden /> Menu
          </summary>
          <div className="absolute right-0 mt-2 w-64 rounded-card border border-border bg-surface p-2 shadow-showcase">
            <ul className="flex flex-col">
              <li className="px-3 pb-2 pt-1">
                <ModeBadges />
              </li>
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="block rounded-control px-3 py-2 text-sm hover:bg-surface-2">
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/app/cart" className="block rounded-control px-3 py-2 text-sm hover:bg-surface-2">
                  Cart
                </Link>
              </li>
              <li className="mt-1 border-t border-border pt-1">
                {ctx ? (
                  <Link href={homeFor(ctx)} className="block rounded-control px-3 py-2 text-sm font-medium hover:bg-surface-2">
                    Open my workspace
                  </Link>
                ) : (
                  <Link href="/auth/sign-in" className="block rounded-control px-3 py-2 text-sm font-medium hover:bg-surface-2">
                    Sign in
                  </Link>
                )}
              </li>
            </ul>
          </div>
        </details>
      </nav>
    </header>
  );
}
