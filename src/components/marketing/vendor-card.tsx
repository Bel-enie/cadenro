import Link from "next/link";
import { ArrowRight, Clock, MapPin } from "lucide-react";
import type { VendorCardDto } from "@/modules/catalog";
import { Badge, Card, DemoLabel, Money, WindowWAT } from "@/components/ui";

export function VendorCard({ v, basePath = "/vendors" }: { v: VendorCardDto; basePath?: string }) {
  return (
    <Card as="li" className="flex flex-col p-5 transition-shadow hover:shadow-showcase">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight">
            <Link href={`${basePath}/${v.slug}`} className="hover:underline">
              {v.name}
            </Link>
          </h3>
          <p className="mt-1 flex items-center gap-1 text-sm text-muted">
            <MapPin className="size-3.5" aria-hidden /> {v.locationText}
          </p>
        </div>
        {v.isDemo && <DemoLabel />}
      </div>
      {v.description && <p className="mt-3 line-clamp-2 text-sm text-muted">{v.description}</p>}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {v.categories.slice(0, 4).map((c) => (
          <Badge key={c}>{c}</Badge>
        ))}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted">From</dt>
          <dd className="font-medium">{v.minPriceKobo ? <Money kobo={v.minPriceKobo} /> : "—"}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted">Next pickup</dt>
          <dd className="font-medium">
            {v.salesPaused ? (
              <Badge tone="warning">Sales paused</Badge>
            ) : v.nextWindow ? (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5 text-muted" aria-hidden />
                <WindowWAT start={v.nextWindow.start} end={v.nextWindow.end} />
              </span>
            ) : (
              <span className="text-muted">No open windows</span>
            )}
          </dd>
        </div>
      </dl>
      <Link href={`${basePath}/${v.slug}`} className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
        View menu <ArrowRight className="size-4" aria-hidden />
      </Link>
    </Card>
  );
}
