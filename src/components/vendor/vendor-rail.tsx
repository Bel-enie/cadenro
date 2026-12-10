"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, ShoppingBag } from "lucide-react";
import { signOutAction } from "@/app/auth/actions";
import { LogoMark } from "@/components/brand/logo";
import { isActivePath } from "@/components/nav/nav-tabs";
import { cn } from "@/components/ui";
import { VENDOR_ICONS, type VendorNavKey } from "./vendor-nav-icons";

export interface RailItem {
  key: VendorNavKey;
  href: string;
  label: string;
  group: string;
  exact?: boolean;
}

/** Width of the rail and height of the top bar: the two edges meet on this grid. */
export const RAIL = "w-[84px]";

const itemClass =
  "group relative grid size-11 place-items-center rounded-full outline-none transition-[background-color,color,box-shadow] duration-[140ms] focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cocoa";

/** Label that slides out to the right on hover and keyboard focus; the link itself carries the accessible name. */
function Tip({ children }: { children: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-[calc(100%+14px)] top-1/2 z-50 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[10px] bg-ink px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-card transition-[opacity,transform] duration-[140ms] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
    >
      {children}
    </span>
  );
}

/**
 * The kitchen workspace's dark icon rail (laptop widths and up). Full height on the left edge; its logo cell is
 * exactly as tall as the top bar so the two hairlines line up. The active section is a filled brand circle.
 */
export function VendorRail({ items }: { items: RailItem[] }) {
  const pathname = usePathname();
  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 hidden flex-col items-center bg-cocoa text-[#e9dccd] print:hidden lg:flex",
        RAIL,
      )}
    >
      <Link
        href="/vendor"
        aria-label="Cadenro kitchen overview"
        className="grid h-[72px] w-full shrink-0 place-items-center border-b border-white/10 outline-none focus-visible:bg-white/5"
      >
        <span className="grid size-11 place-items-center rounded-[14px] bg-white/[0.06] ring-1 ring-white/10">
          <LogoMark tone="reversed" className="size-7" />
        </span>
      </Link>
      <nav
        aria-label="Kitchen workspace"
        className="flex w-full flex-1 flex-col items-center py-4"
      >
        <ul className="flex flex-col items-center gap-1.5">
          {items.map((item, i) => {
            const Icon = VENDOR_ICONS[item.key];
            const active = isActivePath(pathname, item.href, item.exact);
            const newGroup = i > 0 && items[i - 1]!.group !== item.group;
            return (
              <li key={item.href} className="flex flex-col items-center">
                {newGroup && (
                  <span
                    aria-hidden
                    className="mb-2.5 mt-1 h-px w-7 bg-white/10"
                  />
                )}
                <Link
                  href={item.href}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    itemClass,
                    active
                      ? "bg-primary text-white shadow-[0_8px_18px_-8px_rgb(200_68_28/0.9)]"
                      : "text-[#e9dccd]/60 hover:bg-white/10 hover:text-white",
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                  <Tip>{item.label}</Tip>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="flex w-full shrink-0 flex-col items-center gap-1.5 border-t border-white/10 py-4">
        <Link
          href="/app"
          aria-label="Order food (student view)"
          className={cn(
            itemClass,
            "text-[#e9dccd]/60 hover:bg-white/10 hover:text-white",
          )}
        >
          <ShoppingBag className="size-5" aria-hidden />
          <Tip>Order food</Tip>
        </Link>
        <form action={signOutAction}>
          <button
            type="submit"
            aria-label="Sign out"
            className={cn(
              itemClass,
              "text-[#e9dccd]/60 hover:bg-white/10 hover:text-white",
            )}
          >
            <LogOut className="size-5" aria-hidden />
            <Tip>Sign out</Tip>
          </button>
        </form>
      </div>
    </aside>
  );
}
