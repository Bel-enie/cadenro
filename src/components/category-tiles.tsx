import Link from "next/link";
import { UtensilsCrossed } from "lucide-react";
import { DishArt } from "@/components/food-art";
import { cn } from "@/components/ui";

export type CategoryTile = {
  key: string;
  label: string;
  href: string;
  active: boolean;
  /** Kitchens serving this category; shown under the label. */
  count: number;
};

/** Browse-by-category row: a small plate and a word per category, scrolling sideways on phones. */
export function CategoryTiles({
  tiles,
  label,
}: {
  tiles: CategoryTile[];
  label: string;
}) {
  return (
    <nav
      aria-label={label}
      className="-mx-1 flex gap-2.5 overflow-x-auto px-1 pb-2 pt-1"
    >
      {tiles.map((t) => (
        <Link
          key={t.key || "all"}
          href={t.href}
          scroll={false}
          aria-current={t.active ? "page" : undefined}
          className={cn(
            "flex w-[5.75rem] shrink-0 flex-col items-center gap-1.5 rounded-[18px] border px-2 pb-2.5 pt-3 text-center transition-[background-color,border-color,transform,box-shadow] duration-[160ms]",
            t.active
              ? "border-primary bg-primary text-white shadow-[0_10px_20px_-12px_rgb(168_54_26/0.8)]"
              : "border-border bg-surface text-ink hover:-translate-y-0.5 hover:border-primary/40",
          )}
        >
          {t.key === "" ? (
            <span
              className={cn(
                "grid size-12 place-items-center rounded-full",
                t.active ? "bg-white/15" : "bg-primary-soft text-primary",
              )}
            >
              <UtensilsCrossed className="size-5" aria-hidden />
            </span>
          ) : (
            <span className="block size-12 rounded-full ring-2 ring-white/70">
              <DishArt
                name={t.label}
                category={t.label}
                size="fill"
                className="rounded-full"
              />
            </span>
          )}
          <span className="line-clamp-1 text-xs font-semibold">{t.label}</span>
          <span
            className={cn(
              "-mt-1 text-[10px]",
              t.active ? "text-white/75" : "text-muted",
            )}
          >
            {t.count} kitchen{t.count === 1 ? "" : "s"}
          </span>
        </Link>
      ))}
    </nav>
  );
}

/** Builds the tiles for a list of kitchens' categories, with "All" first. */
export function categoryTiles(
  vendors: Array<{ categories: string[] }>,
  active: string,
  hrefFor: (category: string) => string,
): CategoryTile[] {
  const counts = new Map<string, number>();
  for (const v of vendors)
    for (const c of new Set(v.categories))
      counts.set(c, (counts.get(c) ?? 0) + 1);
  const cats = [...counts.keys()].sort();
  return [
    {
      key: "",
      label: "All",
      href: hrefFor(""),
      active: active === "",
      count: vendors.length,
    },
    ...cats.map((c) => ({
      key: c,
      label: c,
      href: hrefFor(c),
      active: active === c,
      count: counts.get(c) ?? 0,
    })),
  ];
}
