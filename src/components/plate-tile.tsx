import Link from "next/link";
import { Timer } from "lucide-react";
import { AddToCartButton } from "@/components/cart/add-to-cart";
import { DishArt } from "@/components/food-art";
import { DemoLabel, Money, cn } from "@/components/ui";
import { cleanName, type Dish } from "@/modules/catalog/dishes";

/**
 * One dish as a top-down plate on a cream tile: name, kitchen, price and an Add button. The dish name is
 * the link (stretched over the tile); Add sits above it so both stay usable. Availability is the kitchen's
 * live figure for its next service day; "Add" only fills the cart and never implies a reservation.
 */
export function PlateTile({
  dish,
  href,
  tone = "primary",
}: {
  dish: Dish;
  href: string;
  tone?: "primary" | "accent";
}) {
  const { item, vendor, leftToday } = dish;
  const soldOut = leftToday !== null && leftToday <= 0;
  return (
    <article className="group relative flex h-full flex-col items-center rounded-[22px] border border-border/70 bg-surface-2/55 px-3 pb-4 pt-5 text-center transition-[background-color,border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:bg-surface hover:shadow-showcase motion-reduce:hover:translate-y-0 sm:px-4 sm:pt-6">
      {vendor.isDemo && (
        <span className="absolute right-2.5 top-2.5 z-10">
          <DemoLabel />
        </span>
      )}
      <span className="block size-28 rounded-full shadow-[0_18px_28px_-18px_rgb(43_26_16/0.55)] transition-transform duration-500 ease-out group-hover:rotate-[8deg] motion-reduce:group-hover:rotate-0 sm:size-36">
        <DishArt
          name={item.name}
          category={item.category}
          size="fill"
          className="rounded-full"
        />
      </span>
      <h3 className="mt-4 font-display text-[1.05rem] font-semibold leading-tight sm:text-lg">
        <Link
          href={href}
          className="after:absolute after:inset-0 after:rounded-[22px] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-primary"
        >
          {cleanName(item.name)}
        </Link>
      </h3>
      <p className="mt-0.5 text-xs text-muted sm:text-sm">
        {cleanName(vendor.name)}
      </p>
      <p
        className={cn(
          "mt-1.5 inline-flex items-center gap-1 text-xs",
          soldOut ? "font-medium text-danger" : "text-muted",
        )}
      >
        <Timer className="size-3.5" aria-hidden />
        {soldOut
          ? "Sold out today"
          : leftToday === null
            ? `${item.prepMinutes} min prep`
            : `${leftToday} left today`}
      </p>
      <p className="mt-auto pt-3 text-lg font-semibold text-primary">
        <Money kobo={item.priceKobo} />
      </p>
      <div className="relative z-10 mt-2.5 w-full">
        <AddToCartButton
          vendor={{ id: vendor.id, slug: vendor.slug, name: vendor.name }}
          item={{
            menuItemId: item.id,
            name: item.name,
            priceKobo: item.priceKobo,
            version: item.version,
          }}
          tone={tone}
          align={tone === "accent" ? "center" : "stretch"}
          disabled={vendor.salesPaused || soldOut}
          disabledReason={
            vendor.salesPaused
              ? "Sales paused"
              : soldOut
                ? "Sold out today"
                : undefined
          }
        />
      </div>
    </article>
  );
}
