import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Bell, Home, LogOut, Receipt, Settings, ShoppingBag, Store } from "lucide-react";
import { signOutAction } from "@/app/auth/actions";
import { Wordmark } from "@/components/marketing/site-nav";
import { ModeBadges } from "@/components/mode-badges";
import { CartLink } from "@/components/cart/cart-link";
import type { SessionContext } from "@/lib/session";
import { unreadCount } from "@/modules/notifications";

const nav: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: "/app", label: "Home", icon: Home },
  { href: "/app/marketplace", label: "Marketplace", icon: Store },
  { href: "/app/orders", label: "Orders", icon: Receipt },
  { href: "/app/notifications", label: "Alerts", icon: Bell },
];

export async function AppShell({ ctx, children }: { ctx: SessionContext; children: React.ReactNode }) {
  const unread = await unreadCount(ctx.user.id);
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="sticky top-0 z-40 border-b border-border bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Wordmark />
            <nav aria-label="Student" className="hidden items-center gap-1 md:flex">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className="relative rounded-control px-3 py-1.5 text-sm text-muted hover:bg-surface-2 hover:text-ink">
                  {n.label}
                  {n.href === "/app/notifications" && unread > 0 && <span className="ml-1 rounded-full bg-primary px-1.5 text-[11px] font-semibold text-white tabular">{unread}</span>}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <ModeBadges className="hidden sm:flex" />
            <CartLink compact />
            {(ctx.memberships.length > 0 || ctx.platformRoles.length > 0) && (
              <Link href={ctx.memberships.length ? "/vendor" : "/admin"} className="hidden rounded-control border border-border px-3 py-1.5 text-sm hover:bg-surface-2 sm:inline-flex">
                {ctx.memberships.length ? "Vendor workspace" : "Admin"}
              </Link>
            )}
            <Link href="/app/settings" aria-label="Account settings" className="grid size-9 place-items-center rounded-control hover:bg-surface-2">
              <Settings className="size-4" aria-hidden />
            </Link>
            <form action={signOutAction}>
              <button type="submit" aria-label="Sign out" className="grid size-9 place-items-center rounded-control hover:bg-surface-2">
                <LogOut className="size-4" aria-hidden />
              </button>
            </form>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 sm:px-6 md:pb-10">
        {children}
      </main>
      <nav aria-label="Student (mobile)" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface md:hidden">
        <ul className="grid grid-cols-5">
          {nav.map((n) => (
            <li key={n.href}>
              <Link href={n.href} className="relative flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted hover:text-ink">
                <n.icon className="size-5" aria-hidden />
                {n.label}
                {n.href === "/app/notifications" && unread > 0 && <span className="absolute right-4 top-1 size-2 rounded-full bg-primary" aria-hidden />}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/app/cart" className="flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted hover:text-ink">
              <ShoppingBag className="size-5" aria-hidden />
              Cart
            </Link>
          </li>
        </ul>
      </nav>
    </div>
  );
}
