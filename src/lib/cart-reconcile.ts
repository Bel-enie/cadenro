import type { Cart, CartLine } from "@/lib/cart";

/**
 * Reconciles a cart saved in the browser with the current public catalogue. Pure: the cart page fetches the
 * catalogue and calls these. Nothing here changes a price or drops a line on its own; every change that
 * affects what the student pays or receives is surfaced as a decision (accept new prices, remove an item,
 * rebuild from a kitchen listed under the same name). Only invisible bookkeeping (a menu version bump with
 * the same price, a renamed slug) is applied silently. The server re-quotes everything when it places a hold.
 */

export interface CatalogVendor {
  id: string;
  slug: string;
  name: string;
  salesPaused: boolean;
}

export interface CatalogItem {
  id: string;
  name: string;
  priceKobo: string;
  version: number;
}

export interface CatalogMenu extends CatalogVendor {
  items: CatalogItem[];
}

export type LineStatus =
  | { status: "ok"; line: CartLine }
  | { status: "price_changed"; line: CartLine; current: CatalogItem }
  | { status: "unavailable"; line: CartLine };

export interface CartReview {
  lines: LineStatus[];
  /** The cart with only invisible bookkeeping updated (same prices, same lines). Null when nothing changed. */
  silentUpdate: Cart | null;
  priceChanges: number;
  unavailable: number;
  /** True when the student must decide something before reserving. */
  needsAttention: boolean;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** The kitchen this cart belongs to, by id only: a different id is a different listing, even with the same slug. */
export function findCartVendor(
  cart: Pick<Cart, "vendorId">,
  vendors: CatalogVendor[],
): CatalogVendor | null {
  return vendors.find((v) => v.id === cart.vendorId) ?? null;
}

/**
 * When the cart's kitchen is gone, a listed kitchen that is plausibly the same one: same slug, the slug without
 * an old "-demo" suffix, or the same name. Offered as a suggestion only.
 */
export function suggestReplacementVendor(
  cart: Pick<Cart, "vendorSlug" | "vendorName">,
  vendors: CatalogVendor[],
): CatalogVendor | null {
  const slugs = new Set([
    cart.vendorSlug,
    cart.vendorSlug.replace(/-demo$/, ""),
  ]);
  return (
    vendors.find((v) => slugs.has(v.slug)) ??
    vendors.find((v) => norm(v.name) === norm(cart.vendorName)) ??
    null
  );
}

export function reviewCart(cart: Cart, menu: CatalogMenu): CartReview {
  let silentChanged =
    cart.vendorSlug !== menu.slug || cart.vendorName !== menu.name;
  const lines: LineStatus[] = cart.lines.map((line) => {
    const current = menu.items.find((i) => i.id === line.menuItemId);
    if (!current) return { status: "unavailable", line };
    if (current.priceKobo !== line.priceKobo)
      return { status: "price_changed", line, current };
    if (current.version !== line.version || current.name !== line.name)
      silentChanged = true;
    return { status: "ok", line };
  });
  const silentUpdate = silentChanged
    ? {
        ...cart,
        vendorSlug: menu.slug,
        vendorName: menu.name,
        lines: cart.lines.map((l) => {
          const current = menu.items.find((i) => i.id === l.menuItemId);
          return current && current.priceKobo === l.priceKobo
            ? { ...l, version: current.version, name: current.name }
            : l;
        }),
      }
    : null;
  const priceChanges = lines.filter((l) => l.status === "price_changed").length;
  const unavailable = lines.filter((l) => l.status === "unavailable").length;
  return {
    lines,
    silentUpdate,
    priceChanges,
    unavailable,
    needsAttention: priceChanges + unavailable > 0 || menu.salesPaused,
  };
}

/** The student accepted the current prices: changed lines take the menu's price and version; nothing else moves. */
export function acceptCurrentPrices(cart: Cart, menu: CatalogMenu): Cart {
  return {
    ...cart,
    lines: cart.lines.map((l) => {
      const current = menu.items.find((i) => i.id === l.menuItemId);
      return current
        ? {
            ...l,
            name: current.name,
            priceKobo: current.priceKobo,
            version: current.version,
          }
        : l;
    }),
  };
}

/** The student removed what the kitchen no longer offers. */
export function withoutUnavailable(cart: Cart, menu: CatalogMenu): Cart {
  return {
    ...cart,
    lines: cart.lines.filter((l) =>
      menu.items.some((i) => i.id === l.menuItemId),
    ),
  };
}

export interface RebuildPreview {
  vendor: CatalogVendor;
  matched: Array<{ line: CartLine; item: CatalogItem }>;
  unmatched: CartLine[];
}

/** Which saved lines exist, by exact name, on a suggested kitchen's current menu, at its current prices. */
export function previewRebuild(cart: Cart, menu: CatalogMenu): RebuildPreview {
  const matched: RebuildPreview["matched"] = [];
  const unmatched: CartLine[] = [];
  for (const line of cart.lines) {
    const item = menu.items.find((i) => norm(i.name) === norm(line.name));
    if (item) matched.push({ line, item });
    else unmatched.push(line);
  }
  return {
    vendor: {
      id: menu.id,
      slug: menu.slug,
      name: menu.name,
      salesPaused: menu.salesPaused,
    },
    matched,
    unmatched,
  };
}

/** Builds the new cart the student asked for from a rebuild preview; quantities are kept, prices are current. */
export function cartFromRebuild(preview: RebuildPreview): Cart | null {
  if (preview.matched.length === 0) return null;
  return {
    vendorId: preview.vendor.id,
    vendorSlug: preview.vendor.slug,
    vendorName: preview.vendor.name,
    lines: preview.matched.map(({ line, item }) => ({
      menuItemId: item.id,
      name: item.name,
      priceKobo: item.priceKobo,
      version: item.version,
      quantity: line.quantity,
    })),
  };
}

/** Whether the pickup window the student picked is still bookable after a refresh. */
export function chosenWindowStatus(
  slotId: string,
  days: Array<{
    slots: Array<{ id: string; active: boolean; bookable: boolean }>;
  }>,
): "none" | "open" | "closed" {
  if (!slotId) return "none";
  const slot = days.flatMap((d) => d.slots).find((s) => s.id === slotId);
  return slot && slot.active && slot.bookable ? "open" : "closed";
}
