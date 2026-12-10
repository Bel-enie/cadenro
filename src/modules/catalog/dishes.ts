import {
  getVendorBySlug,
  type MenuItemDto,
  type VendorCardDto,
} from "@/modules/catalog";

export type Dish = {
  item: MenuItemDto;
  vendor: VendorCardDto;
  /** Portions still sellable in the kitchen's next service day, or null when it sets no limit. */
  leftToday: number | null;
};

/** Older sample rows carried a "(demo)" suffix in their names; strip it if it is still there. */
export const cleanName = (s: string) => s.replace(/\s*\(demo\)$/i, "");

/**
 * Published dishes from the first few kitchens, read from each kitchen's live menu and next service day.
 * Orderable dishes come first (open kitchen, portions left), then by price, so a browse grid leads with
 * what a student can actually buy.
 */
export async function todaysDishes(
  vendors: VendorCardDto[],
  maxVendors = 3,
): Promise<Dish[]> {
  const picked = vendors.slice(0, maxVendors);
  const menus = await Promise.all(
    picked.map((v) => getVendorBySlug(v.slug, 1).catch(() => null)),
  );
  const dishes: Dish[] = [];
  menus.forEach((full, i) => {
    const vendor = picked[i];
    if (!full || !vendor) return;
    const today = full.days[0];
    for (const item of full.items.filter((x) => x.active && !x.archived)) {
      const b = today?.budgets.find((x) => x.menuItemId === item.id);
      dishes.push({ item, vendor, leftToday: b ? b.availablePortions : null });
    }
  });
  const orderable = (d: Dish) =>
    !d.vendor.salesPaused && (d.leftToday === null || d.leftToday > 0) ? 0 : 1;
  return dishes.sort(
    (a, b) =>
      orderable(a) - orderable(b) ||
      Number(a.item.priceKobo) - Number(b.item.priceKobo),
  );
}
