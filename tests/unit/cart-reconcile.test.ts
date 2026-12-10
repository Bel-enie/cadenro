import { describe, expect, it } from "vitest";
import type { Cart } from "@/lib/cart";
import {
  acceptCurrentPrices,
  cartFromRebuild,
  chosenWindowStatus,
  findCartVendor,
  previewRebuild,
  reviewCart,
  suggestReplacementVendor,
  withoutUnavailable,
  type CatalogMenu,
} from "@/lib/cart-reconcile";

const menu: CatalogMenu = {
  id: "v-new",
  slug: "riverside-rice-corner",
  name: "Riverside Rice Corner",
  salesPaused: false,
  items: [
    {
      id: "i-jollof",
      name: "Jollof rice and chicken",
      priceKobo: "250000",
      version: 1,
    },
    {
      id: "i-fried",
      name: "Fried rice and turkey",
      priceKobo: "280000",
      version: 1,
    },
    {
      id: "i-plantain",
      name: "Dodo (plantain)",
      priceKobo: "50000",
      version: 1,
    },
  ],
};

const cart = (over: Partial<Cart> = {}): Cart => ({
  vendorId: "v-new",
  vendorSlug: "riverside-rice-corner",
  vendorName: "Riverside Rice Corner",
  lines: [
    {
      menuItemId: "i-jollof",
      name: "Jollof rice and chicken",
      priceKobo: "250000",
      version: 1,
      quantity: 2,
    },
    {
      menuItemId: "i-plantain",
      name: "Dodo (plantain)",
      priceKobo: "50000",
      version: 1,
      quantity: 1,
    },
  ],
  ...over,
});

describe("saved cart reconciliation", () => {
  it("a fresh cart matching the menu needs nothing", () => {
    const r = reviewCart(cart(), menu);
    expect(r.needsAttention).toBe(false);
    expect(r.silentUpdate).toBeNull();
    expect(r.lines.every((l) => l.status === "ok")).toBe(true);
  });

  it("regression: a cart kept from an earlier deployment (old -demo slug, old ids) is recognised and can be rebuilt on request", () => {
    const stale = cart({
      vendorId: "v-old",
      vendorSlug: "riverside-rice-corner-demo",
      lines: [
        {
          menuItemId: "old-1",
          name: "Jollof rice and chicken",
          priceKobo: "240000",
          version: 3,
          quantity: 2,
        },
        {
          menuItemId: "old-2",
          name: "Fried rice and turkey",
          priceKobo: "280000",
          version: 1,
          quantity: 1,
        },
        {
          menuItemId: "old-3",
          name: "Ofada sauce",
          priceKobo: "300000",
          version: 1,
          quantity: 1,
        },
      ],
    });
    const vendors = [
      {
        id: "v-new",
        slug: "riverside-rice-corner",
        name: "Riverside Rice Corner",
        salesPaused: false,
      },
    ];
    expect(findCartVendor(stale, vendors)).toBeNull();
    expect(suggestReplacementVendor(stale, vendors)?.id).toBe("v-new");
    const preview = previewRebuild(stale, menu);
    expect(preview.matched.map((m) => m.item.id)).toEqual([
      "i-jollof",
      "i-fried",
    ]);
    expect(preview.unmatched.map((l) => l.name)).toEqual(["Ofada sauce"]);
    const rebuilt = cartFromRebuild(preview)!;
    // Quantities kept; ids and prices are the current menu's (the preview shows them before the student agrees).
    expect(rebuilt.lines).toEqual([
      {
        menuItemId: "i-jollof",
        name: "Jollof rice and chicken",
        priceKobo: "250000",
        version: 1,
        quantity: 2,
      },
      {
        menuItemId: "i-fried",
        name: "Fried rice and turkey",
        priceKobo: "280000",
        version: 1,
        quantity: 1,
      },
    ]);
    expect(rebuilt.vendorSlug).toBe("riverside-rice-corner");
  });

  it("a removed kitchen with no plausible replacement offers no suggestion", () => {
    const vendors = [
      {
        id: "v-x",
        slug: "sunrise-amala-spot",
        name: "Sunrise Amala Spot",
        salesPaused: false,
      },
    ];
    const gone = cart({
      vendorId: "v-gone",
      vendorSlug: "closed-kitchen",
      vendorName: "Closed Kitchen",
    });
    expect(findCartVendor(gone, vendors)).toBeNull();
    expect(suggestReplacementVendor(gone, vendors)).toBeNull();
    expect(
      cartFromRebuild(previewRebuild(gone, { ...menu, items: [] })),
    ).toBeNull();
  });

  it("a removed item is flagged, kept until the student removes it, and removal touches nothing else", () => {
    const withGone = cart({
      lines: [
        ...cart().lines,
        {
          menuItemId: "i-gone",
          name: "Ofada sauce",
          priceKobo: "300000",
          version: 1,
          quantity: 1,
        },
      ],
    });
    const r = reviewCart(withGone, menu);
    expect(r.unavailable).toBe(1);
    expect(r.needsAttention).toBe(true);
    expect(r.silentUpdate).toBeNull();
    expect(
      withoutUnavailable(withGone, menu).lines.map((l) => l.menuItemId),
    ).toEqual(["i-jollof", "i-plantain"]);
  });

  it("a changed price is never applied silently; accepting applies only the menu's current price", () => {
    const changed = {
      ...menu,
      items: menu.items.map((i) =>
        i.id === "i-jollof" ? { ...i, priceKobo: "270000", version: 2 } : i,
      ),
    };
    const r = reviewCart(cart(), changed);
    expect(r.priceChanges).toBe(1);
    expect(r.needsAttention).toBe(true);
    const line = r.lines.find((l) => l.line.menuItemId === "i-jollof")!;
    expect(line.status).toBe("price_changed");
    expect(r.silentUpdate).toBeNull();
    const accepted = acceptCurrentPrices(cart(), changed);
    expect(
      accepted.lines.find((l) => l.menuItemId === "i-jollof"),
    ).toMatchObject({ priceKobo: "270000", version: 2, quantity: 2 });
    expect(
      accepted.lines.find((l) => l.menuItemId === "i-plantain"),
    ).toMatchObject({ priceKobo: "50000", quantity: 1 });
  });

  it("a menu version bump with the same price, or a renamed slug, is bookkeeping and applied silently", () => {
    const bumped = {
      ...menu,
      slug: "riverside-rice",
      items: menu.items.map((i) =>
        i.id === "i-plantain" ? { ...i, version: 4 } : i,
      ),
    };
    const r = reviewCart(cart(), bumped);
    expect(r.needsAttention).toBe(false);
    expect(r.silentUpdate?.vendorSlug).toBe("riverside-rice");
    expect(
      r.silentUpdate?.lines.find((l) => l.menuItemId === "i-plantain")?.version,
    ).toBe(4);
  });

  it("a paused kitchen needs attention even when every line matches", () => {
    expect(
      reviewCart(cart(), { ...menu, salesPaused: true }).needsAttention,
    ).toBe(true);
  });

  it("an expired pickup window is reported as closed so the choice is cleared", () => {
    const days = [
      {
        slots: [
          { id: "s1", active: true, bookable: false },
          { id: "s2", active: true, bookable: true },
        ],
      },
    ];
    expect(chosenWindowStatus("s1", days)).toBe("closed");
    expect(chosenWindowStatus("s2", days)).toBe("open");
    expect(chosenWindowStatus("gone", days)).toBe("closed");
    expect(chosenWindowStatus("", days)).toBe("none");
  });
});
