import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  Banknote,
  CalendarDays,
  ChefHat,
  ClipboardList,
  Ellipsis,
  LayoutDashboard,
  LogOut,
  QrCode,
  Settings,
  ShoppingBag,
  UtensilsCrossed,
  Workflow,
} from "lucide-react";
import { signOutAction } from "@/app/auth/actions";
import { Wordmark } from "@/components/marketing/site-nav";
import { ModeBadges } from "@/components/mode-badges";
import { BottomNav, NavTabs, type NavItem } from "@/components/nav/nav-tabs";
import { PopoverMenu } from "@/components/nav/popover-menu";
import { WorkspaceSwitch } from "@/components/nav/workspace-switch";
import { VendorSwitcher } from "@/components/vendor/vendor-switcher";
import { Badge } from "@/components/ui";
import {
  KITCHEN,
  MANAGERS,
  PICKUP,
  type Membership,
  type VendorRole,
} from "@/lib/auth";
import type { SessionContext } from "@/lib/session";

type NavGroup = "Today" | "Plan" | "Manage";

/** Grouped by when a kitchen reaches for it: during service, before service, and occasionally. */
const items: Array<{
  href: string;
  label: string;
  icon: LucideIcon;
  roles: readonly VendorRole[];
  group: NavGroup;
  exact?: boolean;
}> = [
  {
    href: "/vendor",
    label: "Overview",
    icon: LayoutDashboard,
    roles: ["OWNER", "MANAGER", "KITCHEN", "PICKUP"],
    group: "Today",
    exact: true,
  },
  {
    href: "/vendor/kitchen",
    label: "Kitchen",
    icon: ChefHat,
    roles: KITCHEN,
    group: "Today",
  },
  {
    href: "/vendor/pickup",
    label: "Collect",
    icon: QrCode,
    roles: PICKUP,
    group: "Today",
  },
  {
    href: "/vendor/orders",
    label: "Orders",
    icon: ClipboardList,
    roles: ["OWNER", "MANAGER", "KITCHEN", "PICKUP"],
    group: "Today",
  },
  {
    href: "/vendor/planner",
    label: "Planner",
    icon: Workflow,
    roles: KITCHEN,
    group: "Plan",
  },
  {
    href: "/vendor/service-days",
    label: "Pickup times",
    icon: CalendarDays,
    roles: MANAGERS,
    group: "Plan",
  },
  {
    href: "/vendor/menu",
    label: "Menu",
    icon: UtensilsCrossed,
    roles: MANAGERS,
    group: "Plan",
  },
  {
    href: "/vendor/transactions",
    label: "Money",
    icon: Banknote,
    roles: MANAGERS,
    group: "Manage",
  },
  {
    href: "/vendor/settings",
    label: "Settings",
    icon: Settings,
    roles: MANAGERS,
    group: "Manage",
  },
];

export function visibleVendorNav(role: VendorRole) {
  return items.filter((i) => i.roles.includes(role));
}

export function VendorShell({
  ctx,
  membership,
  children,
}: {
  ctx: SessionContext;
  membership: Membership;
  children: React.ReactNode;
}) {
  const nav = visibleVendorNav(membership.role);
  const sidebar: NavItem[] = nav.map((n, i) => {
    const heading = i === 0 || nav[i - 1]!.group !== n.group ? n.group : undefined;
    return {
      href: n.href,
      label: n.label,
      exact: n.exact,
      heading,
      icon: <n.icon className="size-4" aria-hidden />,
    };
  });
  // Phones: the service tabs for this role in the bar (at most four), everything else under More.
  const primary = nav.filter((n) => n.group === "Today").slice(0, 4);
  const more = nav.filter((n) => !primary.includes(n));
  const phone: NavItem[] = primary.map((n) => ({
    href: n.href,
    label: n.label,
    exact: n.exact,
    icon: <n.icon className="size-5" aria-hidden />,
  }));

  const moreMenu = (
    <PopoverMenu
      placement="up"
      align="right"
      buttonClassName="flex w-full flex-col items-center gap-1 pb-2 pt-1.5 text-[11px] text-muted transition-colors hover:text-ink aria-expanded:text-ink"
      button={
        <>
          <span className="grid h-7 w-12 place-items-center">
            <Ellipsis className="size-5" aria-hidden />
          </span>
          More
        </>
      }
    >
      <ul className="flex flex-col">
        {more.map((n) => (
          <li key={n.href}>
            <Link
              href={n.href}
              className="flex items-center gap-2.5 rounded-control px-3 py-2.5 text-sm transition-colors hover:bg-surface-2"
            >
              <n.icon className="size-4 text-muted" aria-hidden /> {n.label}
            </Link>
          </li>
        ))}
        <li className="mt-1 border-t border-border pt-1">
          <Link
            href="/app"
            className="flex items-center gap-2.5 rounded-control px-3 py-2.5 text-sm transition-colors hover:bg-surface-2"
          >
            <ShoppingBag className="size-4 text-muted" aria-hidden /> Order food
            (student view)
          </Link>
        </li>
        <li>
          <form action={signOutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-2.5 rounded-control px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2"
            >
              <LogOut className="size-4 text-muted" aria-hidden /> Sign out
            </button>
          </form>
        </li>
      </ul>
    </PopoverMenu>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-canvas lg:flex-row">
      <aside className="hidden border-r border-border bg-surface lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col">
        <div className="px-4 pb-2 pt-4">
          <Wordmark size="sm" />
          <div className="mt-4 flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold">
              {membership.vendorName}
            </p>
            <Badge tone="info">{membership.role.toLowerCase()}</Badge>
          </div>
          <VendorSwitcher
            memberships={ctx.memberships}
            current={membership.vendorId}
          />
        </div>
        <nav aria-label="Kitchen workspace" className="px-2">
          <NavTabs
            items={sidebar}
            label="Kitchen sections"
            orientation="vertical"
          />
        </nav>
        <div className="mt-auto space-y-3 px-4 pb-4">
          <ModeBadges />
          <WorkspaceSwitch ctx={ctx} current="vendor" />
          <form action={signOutAction}>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
            >
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </form>
        </div>
      </aside>

      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <Wordmark size="sm" />
          <WorkspaceSwitch ctx={ctx} current="vendor" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-4 py-1.5">
          <p className="flex min-w-0 items-center gap-2 text-sm">
            <span className="truncate font-semibold">
              {membership.vendorName}
            </span>
            <Badge tone="info">{membership.role.toLowerCase()}</Badge>
          </p>
          <ModeBadges />
        </div>
        {ctx.memberships.length > 1 && (
          <div className="px-4 pb-2">
            <VendorSwitcher
              memberships={ctx.memberships}
              current={membership.vendorId}
            />
          </div>
        )}
      </header>

      <main
        id="main"
        className="flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:py-6"
      >
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
      <BottomNav
        items={phone}
        label="Kitchen workspace"
        hideFrom="lg"
        trailing={more.length > 0 ? moreMenu : undefined}
      />
    </div>
  );
}
