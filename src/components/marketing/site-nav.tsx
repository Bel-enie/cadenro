import Link from "next/link";
import { LogoLockup } from "@/components/brand/logo";
import { Menu } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { buttonClass } from "@/components/ui";
import { CartLink } from "@/components/cart/cart-link";
import { ModeBadges } from "@/components/mode-badges";
import type { SessionContext } from "@/lib/session";
import { homeFor } from "@/lib/session";
import { NavTabs } from "@/components/nav/nav-tabs";
import { PopoverMenu } from "@/components/nav/popover-menu";

// "Order food" already leads to the menus and Help sits in the footer, so the bar keeps only these two.
const links = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/for-vendors", label: "For kitchens" },
];
const menuLinks = [...links, { href: "/help", label: "Help" }];

export function Wordmark({
  className = "",
  light = false,
  size = "md",
}: {
  className?: string;
  light?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <Link
      href="/"
      className={`logo-link inline-flex items-center rounded-control ${className}`}
      aria-label={`${BRAND.name} home`}
    >
      <LogoLockup tone={light ? "reversed" : "color"} size={size} />
    </Link>
  );
}

export function SiteNav({ ctx }: { ctx: SessionContext | null }) {
  return (
    <header
      id="top"
      className="site-header sticky top-0 z-40 border-b border-border/80 bg-canvas/85 backdrop-blur"
    >
      <nav
        aria-label="Primary"
        className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6"
      >
        <Wordmark />
        <NavTabs
          items={links}
          label="Site sections"
          variant="underline"
          className="hidden gap-7 lg:flex"
        />
        <div className="hidden items-center gap-2 lg:flex">
          <ModeBadges merged className="mr-1" />
          <CartLink />
          {ctx ? (
            <Link
              href={homeFor(ctx)}
              className={buttonClass("secondary", "sm")}
            >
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
        <div className="flex items-center gap-1.5 lg:hidden">
          <CartLink compact />
          <PopoverMenu
            buttonClassName={buttonClass("secondary", "sm")}
            button={
              <>
                <Menu className="size-4" aria-hidden /> Menu
              </>
            }
          >
            <ul className="flex flex-col">
              <li className="px-3 pb-2 pt-1">
                <ModeBadges />
              </li>
              {menuLinks.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="block rounded-control px-3 py-2.5 text-sm transition-colors hover:bg-surface-2"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
              <li className="mt-1 border-t border-border pt-2">
                {ctx ? (
                  <Link
                    href={homeFor(ctx)}
                    className={buttonClass("secondary", "sm", "w-full")}
                  >
                    Open my workspace
                  </Link>
                ) : (
                  <Link
                    href="/auth/sign-in"
                    className={buttonClass("secondary", "sm", "w-full")}
                  >
                    Sign in
                  </Link>
                )}
              </li>
              <li className="pt-2">
                <Link
                  href="/marketplace"
                  className={buttonClass("primary", "sm", "w-full")}
                >
                  Order food
                </Link>
              </li>
            </ul>
          </PopoverMenu>
        </div>
      </nav>
    </header>
  );
}
