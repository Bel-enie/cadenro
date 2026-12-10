"use client";

import { cartCount, useCart } from "@/lib/cart";
import { Bump } from "@/components/motion";

/** Cart count dot for the phone tab bar; bumps when the count changes. */
export function CartBadge({ onPrimary = false }: { onPrimary?: boolean }) {
  const count = cartCount(useCart());
  if (!count) return null;
  return (
    <span className="absolute -right-1 -top-1">
      <Bump
        value={count}
        className={
          onPrimary
            ? "grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold leading-4 text-ink ring-2 ring-surface tabular"
            : "grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-white tabular"
        }
      />
      <span className="sr-only"> ({count} in cart)</span>
    </span>
  );
}
