"use client";

import { Search } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/components/ui";

/**
 * Top-bar search. A plain GET form to the orders overview, so it works without script; on the orders page it keeps
 * the service date being viewed and shows the current query. Matches references, first names and item names.
 */
export function OrderSearch({ className }: { className?: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const onOrders = pathname === "/vendor/orders";
  const date = onOrders ? params.get("date") : null;
  return (
    <form
      action="/vendor/orders"
      role="search"
      className={cn("relative", className)}
    >
      {date && <input type="hidden" name="date" value={date} />}
      <label htmlFor="vendor-order-search" className="sr-only">
        Search orders
      </label>
      <Search
        aria-hidden
        className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-faint"
      />
      <input
        id="vendor-order-search"
        type="search"
        name="q"
        key={onOrders ? (params.get("q") ?? "") : "off"}
        defaultValue={onOrders ? (params.get("q") ?? "") : ""}
        placeholder="Search orders, references or meals"
        maxLength={60}
        autoComplete="off"
        className="h-11 w-full rounded-full border border-border bg-canvas pl-11 pr-4 text-sm text-ink placeholder:text-faint transition-[border-color,box-shadow] duration-[140ms] focus:border-primary focus:shadow-[0_0_0_3px_rgb(200_68_28/0.12)] focus:outline-none"
      />
    </form>
  );
}
