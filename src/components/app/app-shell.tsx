import Link from "next/link";
import {
  Bell,
  Home,
  LogOut,
  Receipt,
  Settings,
  ShoppingBag,
  Store,
} from "lucide-react";
import { signOutAction } from "@/app/auth/actions";
import { Wordmark } from "@/components/marketing/site-nav";
import { ModeFootnote } from "@/components/mode-badges";
import { CartBadge } from "@/components/cart/cart-badge";
import { CartLink } from "@/components/cart/cart-link";
import { BottomNav, NavTabs, type NavItem } from "@/components/nav/nav-tabs";
import { WorkspaceSwitch } from "@/components/nav/workspace-switch";
import type { SessionContext } from "@/lib/session";
import { unreadCount } from "@/modules/notifications";

export async function AppShell({
  ctx,
  children,
}: {
  ctx: SessionContext;
  children: React.ReactNode;
}) {
  const unread = await unreadCount(ctx.user.id);
  const unreadBadge =
    unread > 0 ? (
      <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-white tabular">
        {unread}
      </span>
    ) : null;
  const desktop: NavItem[] = [
    { href: "/app", label: "Home", exact: true },
    { href: "/app/marketplace", label: "Find food" },
    { href: "/app/orders", label: "Orders" },
    { href: "/app/events", label: "Events" },
    { href: "/app/notifications", label: "Alerts", badge: unreadBadge },
  ];
  const phone: NavItem[] = [
    {
      href: "/app",
      label: "Home",
      exact: true,
      icon: <Home className="size-5" aria-hidden />,
    },
    {
      href: "/app/marketplace",
      label: "Find food",
      icon: <Store className="size-5" aria-hidden />,
    },
    {
      href: "/app/cart",
      label: "Cart",
      featured: true,
      icon: <ShoppingBag className="size-6" aria-hidden />,
      badge: <CartBadge onPrimary />,
    },
    {
      href: "/app/orders",
      label: "Orders",
      icon: <Receipt className="size-5" aria-hidden />,
    },
    {
      href: "/app/notifications",
      label: "Alerts",
      icon: <Bell className="size-5" aria-hidden />,
      badge:
        unread > 0 ? (
          <span
            className="absolute right-2 top-0.5 size-2 rounded-full bg-primary"
            aria-label={`${unread} unread`}
          />
        ) : undefined,
    },
  ];
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="sticky top-0 z-40 border-b border-border bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-5">
            <Wordmark size="sm" />
            <nav aria-label="Student" className="hidden md:block">
              <NavTabs items={desktop} label="Student sections" />
            </nav>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <WorkspaceSwitch ctx={ctx} current="student" />
            <span className="hidden md:inline-flex">
              <CartLink compact />
            </span>
            <Link
              href="/app/settings"
              aria-label="Account settings"
              className="grid size-9 place-items-center rounded-control transition-colors hover:bg-surface-2"
            >
              <Settings className="size-4" aria-hidden />
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                aria-label="Sign out"
                className="grid size-9 place-items-center rounded-control transition-colors hover:bg-surface-2"
              >
                <LogOut className="size-4" aria-hidden />
              </button>
            </form>
          </div>
        </div>
      </header>
      <main
        id="main"
        className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 md:pb-10"
      >
        {children}
        <p className="mt-16 text-center text-xs text-muted">
          <Link href="/feedback" className="underline underline-offset-4 hover:text-ink">
            Tell us what you think of Cadenro
          </Link>
        </p>
        <ModeFootnote className="mt-1 text-center text-xs text-muted" />
      </main>
      <BottomNav items={phone} label="Student" />
    </div>
  );
}
