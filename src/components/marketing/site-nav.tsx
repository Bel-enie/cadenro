import Link from "next/link";
import { Menu } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { buttonClass } from "@/components/ui";
import { CartLink } from "@/components/cart/cart-link";
import type { SessionContext } from "@/lib/session";
import { homeFor } from "@/lib/session";

const links = [
  { href: "/#product", label: "Product" },
  { href: "/#students", label: "For students" },
  { href: "/for-vendors", label: "For vendors" },
  { href: "/how-it-works", label: "How it works" },
];

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2 font-semibold tracking-tight text-ink ${className}`} aria-label={`${BRAND.name} home`}>
      <span aria-hidden className="grid size-7 place-items-center rounded-lg bg-primary text-white">
        <span className="size-2.5 rounded-sm bg-accent" />
      </span>
      <span className="text-lg">{BRAND.name}</span>
    </Link>
  );
}

export function SiteNav({ ctx }: { ctx: SessionContext | null }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-canvas/85 backdrop-blur">
      <nav aria-label="Primary" className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Wordmark />
        <ul className="hidden items-center gap-6 text-sm text-muted md:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="hover:text-ink">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="hidden items-center gap-2 md:flex">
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
            Find a meal
          </Link>
        </div>
        <details className="relative md:hidden">
          <summary className={buttonClass("secondary", "sm", "list-none cursor-pointer [&::-webkit-details-marker]:hidden")} aria-label="Open menu">
            <Menu className="size-4" aria-hidden /> Menu
          </summary>
          <div className="absolute right-0 mt-2 w-64 rounded-card border border-border bg-surface p-2 shadow-showcase">
            <ul className="flex flex-col">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="block rounded-control px-3 py-2 text-sm hover:bg-surface-2">
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/marketplace" className="block rounded-control px-3 py-2 text-sm hover:bg-surface-2">
                  Marketplace
                </Link>
              </li>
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
