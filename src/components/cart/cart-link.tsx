"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { cartCount, useCart } from "@/lib/cart";
import { Bump } from "@/components/motion";
import { buttonClass } from "@/components/ui";

export function CartLink({ compact = false }: { compact?: boolean }) {
  const cart = useCart();
  const count = cartCount(cart);
  return (
    <Link
      href="/app/cart"
      className={buttonClass("ghost", "sm", "relative")}
      aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}
    >
      <ShoppingBag className="size-4" aria-hidden />
      {!compact && <span>Cart</span>}
      {count > 0 && (
        <Bump
          value={count}
          className="grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold text-white tabular"
        />
      )}
    </Link>
  );
}
