import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Banknote, CalendarDays, ChefHat, ClipboardList, LayoutDashboard, LogOut, QrCode, Settings, UtensilsCrossed, Workflow } from "lucide-react";
import { signOutAction } from "@/app/auth/actions";
import { Wordmark } from "@/components/marketing/site-nav";
import { ModeBadges } from "@/components/mode-badges";
import { VendorSwitcher } from "@/components/vendor/vendor-switcher";
import { Badge } from "@/components/ui";
import { KITCHEN, MANAGERS, PICKUP, type Membership, type VendorRole } from "@/lib/auth";
import type { SessionContext } from "@/lib/session";

type NavGroup = "Today" | "Plan" | "Manage";
const GROUPS: NavGroup[] = ["Today", "Plan", "Manage"];

/** Grouped by when a kitchen reaches for it: during service, before service, and occasionally. */
const items: Array<{ href: string; label: string; icon: LucideIcon; roles: readonly VendorRole[]; group: NavGroup }> = [
  { href: "/vendor", label: "Overview", icon: LayoutDashboard, roles: ["OWNER", "MANAGER", "KITCHEN", "PICKUP"], group: "Today" },
  { href: "/vendor/orders", label: "Orders", icon: ClipboardList, roles: ["OWNER", "MANAGER", "KITCHEN", "PICKUP"], group: "Today" },
  { href: "/vendor/kitchen", label: "Kitchen", icon: ChefHat, roles: KITCHEN, group: "Today" },
  { href: "/vendor/pickup", label: "Collect", icon: QrCode, roles: PICKUP, group: "Today" },
  { href: "/vendor/planner", label: "Planner", icon: Workflow, roles: KITCHEN, group: "Plan" },
  { href: "/vendor/service-days", label: "Pickup times", icon: CalendarDays, roles: MANAGERS, group: "Plan" },
  { href: "/vendor/menu", label: "Menu", icon: UtensilsCrossed, roles: MANAGERS, group: "Plan" },
  { href: "/vendor/transactions", label: "Money", icon: Banknote, roles: MANAGERS, group: "Manage" },
  { href: "/vendor/settings", label: "Settings", icon: Settings, roles: MANAGERS, group: "Manage" },
];

export function visibleVendorNav(role: VendorRole) {
  return items.filter((i) => i.roles.includes(role));
}

export function VendorShell({ ctx, membership, children }: { ctx: SessionContext; membership: Membership; children: React.ReactNode }) {
  const nav = visibleVendorNav(membership.role);
  return (
    <div className="flex min-h-dvh flex-col bg-canvas lg:flex-row">
      <aside className="border-b border-border bg-surface lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-2 px-4 py-3 lg:flex-col lg:items-start">
          <Wordmark />
          <div className="flex items-center gap-2">
            <Badge tone="info">{membership.role.toLowerCase()}</Badge>
            <VendorSwitcher memberships={ctx.memberships} current={membership.vendorId} />
          </div>
        </div>
        <p className="hidden px-4 text-sm font-medium lg:block">{membership.vendorName}</p>
        <nav aria-label="Vendor" className="overflow-x-auto px-2 pb-2 lg:mt-2 lg:overflow-visible">
          {/* Phones and tablets: one scrollable row. Desktop: short groups with headings. */}
          <ul className="flex gap-1 lg:hidden">
            {nav.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="flex items-center gap-2 whitespace-nowrap rounded-control px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-ink">
                  <n.icon className="size-4" aria-hidden /> {n.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden lg:block">
            {GROUPS.map((g) => {
              const list = nav.filter((n) => n.group === g);
              if (!list.length) return null;
              return (
                <div key={g} className="mb-3">
                  <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-faint">{g}</p>
                  <ul className="flex flex-col gap-0.5">
                    {list.map((n) => (
                      <li key={n.href}>
                        <Link href={n.href} className="flex items-center gap-2 whitespace-nowrap rounded-control px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-ink">
                          <n.icon className="size-4" aria-hidden /> {n.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </nav>
        <div className="hidden px-4 lg:mt-auto lg:block lg:pb-4">
          <ModeBadges className="mb-3" />
          <div className="flex items-center justify-between text-sm">
            <Link href="/app" className="text-muted hover:text-ink">
              Student view
            </Link>
            <form action={signOutAction}>
              <button type="submit" className="inline-flex items-center gap-1 text-muted hover:text-ink">
                <LogOut className="size-4" aria-hidden /> Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>
      <main id="main" className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-4 flex items-center justify-between lg:hidden">
          <ModeBadges />
          <form action={signOutAction}>
            <button type="submit" className="text-sm text-muted underline">
              Sign out
            </button>
          </form>
        </div>
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
