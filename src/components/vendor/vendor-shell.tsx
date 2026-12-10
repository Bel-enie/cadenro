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

const items: Array<{ href: string; label: string; icon: LucideIcon; roles: readonly VendorRole[] }> = [
  { href: "/vendor", label: "Overview", icon: LayoutDashboard, roles: ["OWNER", "MANAGER", "KITCHEN", "PICKUP"] },
  { href: "/vendor/orders", label: "Orders", icon: ClipboardList, roles: ["OWNER", "MANAGER", "KITCHEN", "PICKUP"] },
  { href: "/vendor/kitchen", label: "Kitchen board", icon: ChefHat, roles: KITCHEN },
  { href: "/vendor/planner", label: "Production planner", icon: Workflow, roles: KITCHEN },
  { href: "/vendor/pickup", label: "Pickup scanner", icon: QrCode, roles: PICKUP },
  { href: "/vendor/menu", label: "Menu", icon: UtensilsCrossed, roles: MANAGERS },
  { href: "/vendor/service-days", label: "Service days & windows", icon: CalendarDays, roles: MANAGERS },
  { href: "/vendor/transactions", label: "Transactions", icon: Banknote, roles: MANAGERS },
  { href: "/vendor/settings", label: "Settings & staff", icon: Settings, roles: MANAGERS },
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
        <nav aria-label="Vendor" className="overflow-x-auto px-2 pb-2 lg:mt-4 lg:overflow-visible">
          <ul className="flex gap-1 lg:flex-col">
            {nav.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="flex items-center gap-2 whitespace-nowrap rounded-control px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-ink">
                  <n.icon className="size-4" aria-hidden /> {n.label}
                </Link>
              </li>
            ))}
          </ul>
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
