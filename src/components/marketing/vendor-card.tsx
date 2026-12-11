import Link from "next/link";
import { ArrowRight, Clock, MapPin } from "lucide-react";
import type { VendorCardDto } from "@/modules/catalog";
import { CategoryStrip } from "@/components/food-art";
import { Badge, Card, Money, WindowWAT } from "@/components/ui";
import { RatingLine } from "@/components/reviews/stars";

export function VendorCard({
  v,
  basePath = "/vendors",
}: {
  v: VendorCardDto;
  basePath?: string;
}) {
  const href = `${basePath}/${v.slug}`;
  return (
    <Card
      as="li"
      className="lift group relative flex animate-enter-fast flex-col overflow-hidden has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-primary"
    >
      <div className="relative flex items-end justify-between gap-3 bg-[linear-gradient(135deg,#fdf0cf_0%,#fbe6dc_100%)] px-5 pb-4 pt-5">
        <CategoryStrip categories={v.categories} vendorName={v.name} />
        <div className="flex flex-col items-end gap-1">
          {v.salesPaused && <Badge tone="warning">Sales paused</Badge>}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-xl font-semibold leading-tight tracking-tight">
          <Link
            href={href}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none group-focus-within:underline"
          >
            {v.name}
          </Link>
        </h3>
        <p className="mt-1 flex items-center gap-1 text-sm text-muted">
          <MapPin className="size-3.5" aria-hidden /> {v.locationText}
        </p>
        {v.rating && (
          <RatingLine
            average={v.rating.average}
            count={v.rating.count}
            className="mt-1.5"
          />
        )}
        {v.description && (
          <p className="mt-3 line-clamp-2 text-sm text-muted">
            {v.description}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {v.categories.slice(0, 4).map((c) => (
            <Badge key={c}>{c}</Badge>
          ))}
          <Badge>
            {v.itemCount} dish{v.itemCount === 1 ? "" : "es"}
          </Badge>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted">
              Plates from
            </dt>
            <dd className="font-semibold">
              {v.minPriceKobo ? <Money kobo={v.minPriceKobo} /> : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted">
              Next pickup
            </dt>
            <dd className="font-medium">
              {v.salesPaused ? (
                <span className="text-muted">Paused</span>
              ) : v.nextWindow ? (
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5 text-primary" aria-hidden />
                  <WindowWAT
                    start={v.nextWindow.start}
                    end={v.nextWindow.end}
                  />
                </span>
              ) : (
                <span className="text-muted">No open windows</span>
              )}
            </dd>
          </div>
        </dl>
        <span
          aria-hidden
          className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary"
        >
          See the menu{" "}
          <ArrowRight className="size-4 transition-transform duration-[240ms] ease-out-soft group-hover:translate-x-1" />
        </span>
      </div>
    </Card>
  );
}
