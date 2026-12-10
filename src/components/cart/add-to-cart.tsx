"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { addToCart, readCart } from "@/lib/cart";
import { buttonClass, cn } from "@/components/ui";

/**
 * Adds a meal to the browser cart. "Added" means added to the cart only: nothing is reserved until the
 * student picks a pickup window and the server places a hold, and the copy never suggests otherwise.
 * Switching kitchens asks first instead of silently discarding the other kitchen's cart.
 */
export function AddToCartButton({
  vendor,
  item,
  disabled,
  disabledReason,
  tone = "primary",
  align = "end",
}: {
  vendor: { id: string; slug: string; name: string };
  item: {
    menuItemId: string;
    name: string;
    priceKobo: string;
    version: number;
  };
  disabled?: boolean;
  disabledReason?: string;
  /** Accent is the saffron pill used on the public menu tiles. */
  tone?: "primary" | "accent";
  /** "center" and "stretch" suit narrow tiles: the switch-kitchen prompt then fits the tile. */
  align?: "end" | "center" | "stretch";
}) {
  const narrow = align !== "end";
  const [state, setState] = useState<
    | { kind: "idle" }
    | { kind: "added" }
    | { kind: "confirm"; otherVendor: string; otherCount: number }
  >({ kind: "idle" });
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  if (disabled) {
    return (
      <button
        type="button"
        disabled
        className={buttonClass(
          "secondary",
          "sm",
          align === "stretch" ? "w-full" : undefined,
        )}
        title={disabledReason}
      >
        {disabledReason ?? "Unavailable"}
      </button>
    );
  }

  function add(replace = false) {
    const current = readCart();
    if (
      !replace &&
      current &&
      current.vendorId !== vendor.id &&
      current.lines.length > 0
    ) {
      setState({
        kind: "confirm",
        otherVendor: current.vendorName,
        otherCount: current.lines.reduce((n, l) => n + l.quantity, 0),
      });
      return;
    }
    addToCart(vendor, item);
    setState({ kind: "added" });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState({ kind: "idle" }), 1800);
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-1.5",
        align === "end"
          ? "items-end"
          : align === "center"
            ? "items-center"
            : "items-stretch",
      )}
    >
      <button
        type="button"
        className={buttonClass(
          state.kind === "added" ? "secondary" : tone,
          "sm",
          cn(
            "min-w-[5.5rem]",
            tone === "accent" && "rounded-full",
            align === "stretch" && "w-full",
          ),
        )}
        onClick={() => add()}
        aria-describedby={
          state.kind === "confirm" ? `switch-${item.menuItemId}` : undefined
        }
      >
        {state.kind === "added" ? (
          <>
            <Check className="size-4 animate-pop text-success" aria-hidden />{" "}
            Added
          </>
        ) : (
          <>
            <Plus className="size-4" aria-hidden /> Add
          </>
        )}
      </button>
      <p className="sr-only" aria-live="polite">
        {state.kind === "added"
          ? `${item.name} added to your cart. It is not reserved until you choose a pickup window.`
          : ""}
      </p>
      {state.kind === "added" && (
        <Link
          href="/app/cart"
          className={cn(
            "animate-enter-fast text-xs font-medium text-primary underline-offset-4 hover:underline",
            narrow && "self-center",
          )}
        >
          View cart
        </Link>
      )}
      {state.kind === "confirm" && (
        <div
          id={`switch-${item.menuItemId}`}
          role="alert"
          className={cn(
            "animate-enter-fast rounded-control border border-warning/30 bg-warning-bg p-3 text-left text-xs text-ink",
            narrow ? "w-full" : "w-64",
          )}
        >
          <p>
            Your cart has {state.otherCount} item
            {state.otherCount === 1 ? "" : "s"} from{" "}
            <strong>{state.otherVendor}</strong>. Each order comes from one
            kitchen.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className={buttonClass("primary", "sm", "h-8 px-2.5 text-xs")}
              onClick={() => add(true)}
            >
              Start a new cart
            </button>
            <button
              type="button"
              className={buttonClass("secondary", "sm", "h-8 px-2.5 text-xs")}
              onClick={() => setState({ kind: "idle" })}
            >
              Keep my cart
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
