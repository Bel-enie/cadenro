"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Marks items that appear between server refreshes. Items carry data-arrival-key (identity + state) and
 * optionally data-arrival-order (the order id). A new key gets a one-time "arrived" treatment (a short rise and a
 * warm tint that settles, no flashing); a new order id is announced politely to screen readers. Nothing is
 * animated on first load.
 */
export function ArrivalWatcher({
  children,
  noun = "paid order",
}: {
  children: ReactNode;
  noun?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const live = useRef<HTMLParagraphElement>(null);
  const seenKeys = useRef<Set<string> | null>(null);
  const seenOrders = useRef(new Set<string>());

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const nodes = Array.from(
      el.querySelectorAll<HTMLElement>("[data-arrival-key]"),
    );
    if (seenKeys.current) {
      let fresh = 0;
      for (const n of nodes) {
        if (seenKeys.current.has(n.dataset.arrivalKey!)) continue;
        n.classList.remove("arrived");
        void n.offsetWidth;
        n.classList.add("arrived");
        const o = n.dataset.arrivalOrder;
        if (o && !seenOrders.current.has(o)) fresh++;
      }
      if (fresh && live.current)
        live.current.textContent = `${fresh} new ${noun}${fresh === 1 ? "" : "s"}`;
    }
    seenKeys.current = new Set(nodes.map((n) => n.dataset.arrivalKey!));
    for (const n of nodes)
      if (n.dataset.arrivalOrder)
        seenOrders.current.add(n.dataset.arrivalOrder);
  });

  return (
    <div ref={root}>
      {children}
      <p ref={live} className="sr-only" aria-live="polite" />
    </div>
  );
}
