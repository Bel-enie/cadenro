import Link from "next/link";
import { Suspense } from "react";
import {
  Bell,
  ChevronDown,
  Ellipsis,
  LogOut,
  Settings,
  ShoppingBag,
} from "lucide-react";
import { signOutAction } from "@/app/auth/actions";
import { markVendorNotificationsReadAction } from "@/app/vendor/actions";
import { CurrentPathInput } from "@/components/current-path-input";
import { Wordmark } from "@/components/marketing/site-nav";
import { ModeFootnote } from "@/components/mode-badges";
import { BottomNav, type NavItem } from "@/components/nav/nav-tabs";
import { PopoverMenu } from "@/components/nav/popover-menu";
import { WorkspaceSwitch } from "@/components/nav/workspace-switch";
import { Badge, cn } from "@/components/ui";
import { OrderSearch } from "@/components/vendor/order-search";
import {
  VENDOR_ICONS,
  type VendorNavKey,
} from "@/components/vendor/vendor-nav-icons";
import { VendorRail, type RailItem } from "@/components/vendor/vendor-rail";
import { VendorSwitcher } from "@/components/vendor/vendor-switcher";
import {
  KITCHEN,
  MANAGERS,
  PICKUP,
  type Membership,
  type VendorRole,
} from "@/lib/auth";
import type { SessionContext } from "@/lib/session";
import { requestTime } from "@/lib/time";
import {
  listVendorNotifications,
  type NotificationDto,
} from "@/modules/notifications";
import { sinceLabel } from "@/modules/orders/board";

type NavGroup = "Today" | "Plan" | "Manage";

/** Grouped by when a kitchen reaches for it: during service, before service, and occasionally. */
const items: Array<{
  key: VendorNavKey;
  href: string;
  label: string;
  roles: readonly VendorRole[];
  group: NavGroup;
  exact?: boolean;
}> = [
  {
    key: "overview",
    href: "/vendor",
    label: "Overview",
    roles: ["OWNER", "MANAGER", "KITCHEN", "PICKUP"],
    group: "Today",
    exact: true,
  },
  {
    key: "orders",
    href: "/vendor/orders",
    label: "Orders",
    roles: ["OWNER", "MANAGER", "KITCHEN", "PICKUP"],
    group: "Today",
  },
  {
    key: "kitchen",
    href: "/vendor/kitchen",
    label: "Kitchen",
    roles: KITCHEN,
    group: "Today",
  },
  {
    key: "collect",
    href: "/vendor/pickup",
    label: "Collect",
    roles: PICKUP,
    group: "Today",
  },
  {
    key: "planner",
    href: "/vendor/planner",
    label: "Planner",
    roles: KITCHEN,
    group: "Plan",
  },
  {
    key: "pickup-times",
    href: "/vendor/service-days",
    label: "Pickup times",
    roles: MANAGERS,
    group: "Plan",
  },
  {
    key: "menu",
    href: "/vendor/menu",
    label: "Menu",
    roles: MANAGERS,
    group: "Plan",
  },
  {
    key: "events",
    href: "/vendor/events",
    label: "Events",
    roles: MANAGERS,
    group: "Plan",
  },
  {
    key: "money",
    href: "/vendor/transactions",
    label: "Money",
    roles: MANAGERS,
    group: "Manage",
  },
  {
    key: "settings",
    href: "/vendor/settings",
    label: "Settings",
    roles: MANAGERS,
    group: "Manage",
  },
];

export function visibleVendorNav(role: VendorRole) {
  return items.filter((i) => i.roles.includes(role));
}

const iconButton =
  "relative grid size-11 place-items-center rounded-full border border-border bg-surface text-ink transition-colors duration-[140ms] hover:bg-surface-2 aria-expanded:bg-surface-2";

/** Kitchen notifications (new paid order, paid order without a slot, payment cases) for the signed-in staff member. */
function NotificationBell({
  notes,
  unread,
  now,
}: {
  notes: NotificationDto[];
  unread: number;
  now: number;
}) {
  return (
    <PopoverMenu
      align="right"
      buttonLabel={
        unread > 0 ? `Notifications, ${unread} unread` : "Notifications"
      }
      buttonClassName={iconButton}
      panelClassName="w-[min(22rem,calc(100vw-2rem))]! p-0!"
      button={
        <>
          <Bell className="size-5" aria-hidden />
          {unread > 0 && (
            <span
              aria-hidden
              className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-white ring-2 ring-surface"
            >
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </>
      }
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <p className="text-sm font-semibold">Notifications</p>
        {unread > 0 && (
          <form action={markVendorNotificationsReadAction}>
            <Suspense fallback={null}>
              <CurrentPathInput />
            </Suspense>
            <button
              type="submit"
              className="text-xs font-medium text-primary hover:underline"
            >
              Mark all read
            </button>
          </form>
        )}
      </div>
      {notes.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted">
          Nothing yet. New paid orders show up here.
        </p>
      ) : (
        <ul className="max-h-96 overflow-y-auto p-1.5">
          {notes.map((n) => (
            <li key={n.id}>
              <Link
                href={n.link ?? "/vendor/orders"}
                className="flex gap-3 rounded-control px-2.5 py-2.5 transition-colors hover:bg-surface-2"
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    n.readAt ? "bg-transparent" : "bg-primary",
                  )}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-snug">
                    {n.title}
                    {!n.readAt && <span className="sr-only"> (unread)</span>}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-xs text-muted">
                    {n.body}
                  </span>
                  <span className="mt-1 block text-[11px] text-faint">
                    {sinceLabel(n.createdAt, now)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PopoverMenu>
  );
}

function AccountMenu({ ctx, role }: { ctx: SessionContext; role: VendorRole }) {
  const name = ctx.user.displayName || ctx.user.email;
  return (
    <PopoverMenu
      align="right"
      buttonLabel={`Account menu for ${name}`}
      buttonClassName="flex h-11 items-center gap-2.5 rounded-full border border-border bg-surface py-1 pl-1 pr-3 transition-colors duration-[140ms] hover:bg-surface-2 aria-expanded:bg-surface-2"
      button={
        <>
          <span
            aria-hidden
            className="grid size-9 place-items-center rounded-full bg-cocoa text-sm font-bold text-white"
          >
            {name.charAt(0).toUpperCase()}
          </span>
          <span className="hidden max-w-32 truncate text-sm font-medium xl:block">
            {name.split(" ")[0]}
          </span>
          <ChevronDown className="size-4 text-muted" aria-hidden />
        </>
      }
    >
      <div className="border-b border-border px-3 pb-2.5 pt-1.5">
        <p className="truncate text-sm font-semibold">{name}</p>
        <p className="truncate text-xs text-muted">{ctx.user.email}</p>
      </div>
      <ul className="flex flex-col pt-1">
        {MANAGERS.includes(role) && (
          <li>
            <Link
              href="/vendor/settings"
              className="flex items-center gap-2.5 rounded-control px-3 py-2.5 text-sm transition-colors hover:bg-surface-2"
            >
              <Settings className="size-4 text-muted" aria-hidden /> Kitchen
              settings
            </Link>
          </li>
        )}
        <li>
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
}

/**
 * Kitchen workspace frame. From laptop width: a dark icon rail down the left edge and a 72px top bar across the
 * top, meeting on one line (the rail's logo cell is the same height as the bar and carries the same hairline).
 * Phones keep a compact header and the bottom tab bar. Rail and bar are hidden when printing.
 */
export async function VendorShell({
  ctx,
  membership,
  children,
}: {
  ctx: SessionContext;
  membership: Membership;
  children: React.ReactNode;
}) {
  const nav = visibleVendorNav(membership.role);
  const { items: notes, unread } = await listVendorNotifications(
    ctx.user.id,
    8,
  );
  const now = requestTime();
  const rail: RailItem[] = nav.map(({ key, href, label, group, exact }) => ({
    key,
    href,
    label,
    group,
    exact,
  }));

  // Phones: the service tabs for this role in the bar (at most four), everything else under More.
  const primary = nav.filter((n) => n.group === "Today").slice(0, 4);
  const more = nav.filter((n) => !primary.includes(n));
  const phone: NavItem[] = primary.map((n) => {
    const Icon = VENDOR_ICONS[n.key];
    return {
      href: n.href,
      label: n.label,
      exact: n.exact,
      icon: <Icon className="size-5" aria-hidden />,
    };
  });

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
        {more.map((n) => {
          const Icon = VENDOR_ICONS[n.key];
          return (
            <li key={n.href}>
              <Link
                href={n.href}
                className="flex items-center gap-2.5 rounded-control px-3 py-2.5 text-sm transition-colors hover:bg-surface-2"
              >
                <Icon className="size-4 text-muted" aria-hidden /> {n.label}
              </Link>
            </li>
          );
        })}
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

  const bell = <NotificationBell notes={notes} unread={unread} now={now} />;

  return (
    <div className="min-h-dvh bg-canvas">
      <VendorRail items={rail} />
      <div className="flex min-h-dvh flex-col lg:pl-[84px] print:pl-0">
        <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-md print:hidden">
          {/* Laptop and up: one 72px bar. */}
          <div className="hidden h-[72px] items-center gap-5 px-6 lg:flex xl:px-8">
            <div className="flex w-60 min-w-0 shrink-0 flex-col justify-center">
              <p className="flex min-w-0 items-center gap-2">
                <span className="truncate text-[15px] font-semibold tracking-tight">
                  {membership.vendorName}
                </span>
                <Badge tone="info">{membership.role.toLowerCase()}</Badge>
              </p>
              {ctx.memberships.length > 1 ? (
                <VendorSwitcher
                  memberships={ctx.memberships}
                  current={membership.vendorId}
                />
              ) : (
                <p className="truncate text-xs text-muted">Kitchen workspace</p>
              )}
            </div>
            <Suspense fallback={<div className="h-11 w-full max-w-md" />}>
              <OrderSearch className="w-full max-w-md" />
            </Suspense>
            <div className="ml-auto flex items-center gap-2.5">
              <WorkspaceSwitch ctx={ctx} current="vendor" />
              {bell}
              <AccountMenu ctx={ctx} role={membership.role} />
            </div>
          </div>

          {/* Phones and tablets. */}
          <div className="lg:hidden">
            <div className="flex h-14 items-center justify-between gap-2 px-4">
              <Wordmark size="sm" />
              <div className="flex items-center gap-2">
                <WorkspaceSwitch ctx={ctx} current="vendor" />
                {bell}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-4 py-1.5">
              <p className="flex min-w-0 items-center gap-2 text-sm">
                <span className="truncate font-semibold">
                  {membership.vendorName}
                </span>
                <Badge tone="info">{membership.role.toLowerCase()}</Badge>
              </p>
            </div>
            {ctx.memberships.length > 1 && (
              <div className="px-4 pb-2">
                <VendorSwitcher
                  memberships={ctx.memberships}
                  current={membership.vendorId}
                />
              </div>
            )}
          </div>
        </header>

        <main
          id="main"
          className="flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8 print:p-0"
        >
          <div className="mx-auto max-w-[1360px]">
            {children}
            <p className="mt-16 text-center text-xs text-muted print:hidden">
              <Link href="/feedback" className="underline underline-offset-4 hover:text-ink">
                Tell us what you think of Cadenro
              </Link>
            </p>
            <ModeFootnote className="mt-1 text-center text-xs text-muted print:hidden" />
          </div>
        </main>
      </div>
      <BottomNav
        items={phone}
        label="Kitchen workspace"
        hideFrom="lg"
        trailing={more.length > 0 ? moreMenu : undefined}
      />
    </div>
  );
}
