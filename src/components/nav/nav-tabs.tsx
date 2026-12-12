"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui";

export interface NavItem {
  href: string;
  label: string;
  icon?: ReactNode;
  badge?: ReactNode;
  /** Match only this exact path (section roots like /app or /vendor). */
  exact?: boolean;
  /** Vertical lists: a small group heading rendered before this item. */
  heading?: string;
  /** Phone tab bar: draw this item as the raised centre button. */
  featured?: boolean;
}

export function isActivePath(
  pathname: string,
  href: string,
  exact?: boolean,
): boolean {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Navigation with one indicator that slides to the active link (240ms, in-out easing). The indicator is
 * positioned through refs after layout, so there is no hydration flash; until it is placed, and with motion
 * reduced or script unavailable, the active link carries its own static style and aria-current="page".
 */
export function NavTabs({
  items,
  label,
  orientation = "horizontal",
  variant = "pill",
  className,
  itemClassName,
}: {
  items: NavItem[];
  label: string;
  orientation?: "horizontal" | "vertical";
  variant?: "pill" | "underline";
  className?: string;
  itemClassName?: string;
}) {
  const pathname = usePathname();
  const listRef = useRef<HTMLUListElement>(null);
  const markRef = useRef<HTMLLIElement>(null);
  const placed = useRef(false);
  const activeHref =
    items.find((i) => isActivePath(pathname, i.href, i.exact))?.href ?? null;

  useLayoutEffect(() => {
    const list = listRef.current;
    const mark = markRef.current;
    if (!list || !mark) return;
    const place = () => {
      const a = list.querySelector<HTMLElement>('a[aria-current="page"]');
      if (!a) {
        mark.style.opacity = "0";
        return;
      }
      const first = !placed.current;
      if (first) mark.style.transition = "none";
      // Measured against the list, not offsetLeft/offsetTop: each link sits in its own positioned <li>, so its
      // offsets are relative to that item (always 0) and the indicator would stay on the first link.
      const l = list.getBoundingClientRect();
      const r = a.getBoundingClientRect();
      const x = r.left - l.left - list.clientLeft;
      const y = r.top - l.top - list.clientTop;
      if (variant === "underline") {
        mark.style.width = `${a.offsetWidth}px`;
        mark.style.height = "2px";
        mark.style.transform = `translate(${x}px, ${y + a.offsetHeight - 2}px)`;
      } else {
        mark.style.width = `${a.offsetWidth}px`;
        mark.style.height = `${a.offsetHeight}px`;
        mark.style.transform = `translate(${x}px, ${y}px)`;
      }
      mark.style.opacity = "1";
      list.dataset.ready = "";
      if (first) {
        void mark.offsetWidth;
        mark.style.transition = "";
        placed.current = true;
      }
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(list);
    return () => ro.disconnect();
  }, [activeHref, variant, orientation]);

  return (
    <ul
      ref={listRef}
      aria-label={label}
      className={cn(
        "group relative",
        orientation === "horizontal"
          ? "flex items-center gap-1"
          : "flex flex-col gap-0.5",
        className,
      )}
    >
      <li
        ref={markRef}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute left-0 top-0 opacity-0 transition-[transform,width,height,opacity] duration-[240ms] ease-in-out-soft motion-reduce:transition-none",
          variant === "underline"
            ? "rounded-full bg-primary"
            : "rounded-control bg-surface-2 shadow-[inset_0_0_0_1px_var(--color-border)]",
        )}
      />
      {items.map((i) => {
        const active = i.href === activeHref;
        return (
          <li key={i.href} className="relative">
            {i.heading && (
              <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-faint first:pt-1">
                {i.heading}
              </p>
            )}
            <Link
              href={i.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative z-[1] flex items-center gap-2 whitespace-nowrap rounded-control transition-colors duration-[140ms]",
                variant === "pill" ? "px-3 py-2 text-sm" : "py-2 text-sm",
                active ? "font-medium text-ink" : "text-muted hover:text-ink",
                active &&
                  variant === "pill" &&
                  "bg-surface-2 group-data-[ready]:bg-transparent",
                active &&
                  variant === "underline" &&
                  "shadow-[inset_0_-2px_0_var(--color-primary)] group-data-[ready]:shadow-none",
                !active && variant === "pill" && "hover:bg-surface-2/60",
                itemClassName,
              )}
            >
              {i.icon}
              <span>{i.label}</span>
              {i.badge}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Phone tab bar: the active tab gets a pill behind its icon that grows in (240ms) and the primary colour. */
export function BottomNav({
  items,
  label,
  trailing,
  hideFrom = "md",
}: {
  items: NavItem[];
  label: string;
  trailing?: ReactNode;
  hideFrom?: "md" | "lg";
}) {
  const pathname = usePathname();
  const activeHref =
    items.find((i) => isActivePath(pathname, i.href, i.exact))?.href ?? null;
  return (
    <nav
      aria-label={label}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur",
        hideFrom === "md" ? "md:hidden" : "lg:hidden",
      )}
    >
      <ul className="flex">
        {items.map((i) => {
          const active = i.href === activeHref;
          return (
            <li key={i.href} className="flex-1">
              {i.featured ? (
                <Link
                  href={i.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex flex-col items-center gap-1 pb-2 text-[11px] transition-colors duration-[140ms]",
                    active
                      ? "font-semibold text-primary"
                      : "text-muted hover:text-ink",
                  )}
                >
                  <span
                    className={cn(
                      "relative -mt-5 grid size-14 place-items-center rounded-full text-white ring-4 ring-surface transition-[background-color,transform] duration-[140ms] active:scale-95",
                      active
                        ? "bg-primary-dark shadow-[0_10px_20px_-8px_rgb(168_54_26/0.8)]"
                        : "bg-primary shadow-[0_10px_20px_-10px_rgb(168_54_26/0.7)]",
                    )}
                  >
                    {i.icon}
                    {i.badge}
                  </span>
                  {i.label}
                </Link>
              ) : (
                <Link
                  href={i.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex flex-col items-center gap-1 pb-2 pt-1.5 text-[11px] transition-colors duration-[140ms]",
                    active
                      ? "font-semibold text-primary"
                      : "text-muted hover:text-ink",
                  )}
                >
                  <span className="relative grid h-7 w-12 place-items-center">
                    <span
                      aria-hidden
                      className={cn(
                        "absolute inset-0 rounded-full bg-primary-soft transition-[transform,opacity] duration-[240ms] ease-out-soft motion-reduce:transition-none",
                        active
                          ? "scale-100 opacity-100"
                          : "scale-x-50 opacity-0",
                      )}
                    />
                    <span className="relative">{i.icon}</span>
                    {i.badge}
                  </span>
                  {i.label}
                </Link>
              )}
            </li>
          );
        })}
        {trailing && <li className="flex-1">{trailing}</li>}
      </ul>
    </nav>
  );
}
