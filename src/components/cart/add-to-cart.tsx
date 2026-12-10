"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { addToCart } from "@/lib/cart";
import { buttonClass } from "@/components/ui";

export function AddToCartButton({
  vendor,
  item,
  disabled,
  disabledReason,
}: {
  vendor: { id: string; slug: string; name: string };
  item: { menuItemId: string; name: string; priceKobo: string; version: number };
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [state, setState] = useState<"idle" | "added" | "replaced">("idle");
  if (disabled) {
    return (
      <button type="button" disabled className={buttonClass("secondary", "sm")} title={disabledReason}>
        {disabledReason ?? "Unavailable"}
      </button>
    );
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        className={buttonClass(state === "idle" ? "primary" : "secondary", "sm")}
        onClick={() => {
          const r = addToCart(vendor, item);
          setState(r.replacedVendor ? "replaced" : "added");
          window.setTimeout(() => setState("idle"), 1800);
        }}
        aria-live="polite"
      >
        {state === "idle" ? (
          <>
            <Plus className="size-4" aria-hidden /> Add
          </>
        ) : (
          <>
            <Check className="size-4" aria-hidden /> Added
          </>
        )}
      </button>
      {state === "replaced" && <p className="text-xs text-warning">Your cart now holds items from {vendor.name} only (one vendor per order).</p>}
    </div>
  );
}
