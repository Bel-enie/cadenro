import { Info, MapPin } from "lucide-react";
import type { VendorPublicDto } from "@/modules/catalog";
import { AddToCartButton } from "@/components/cart/add-to-cart";
import { Badge, Card, DateWAT, DemoLabel, Money, Notice, WindowWAT } from "@/components/ui";

/** Public storefront body, reused by /vendors/[slug] and /app/vendors/[slug]. */
export function Storefront({ v }: { v: VendorPublicDto }) {
  const today = v.days[0];
  const availabilityFor = (itemId: string) => today?.budgets.find((b) => b.menuItemId === itemId)?.availablePortions ?? null;
  const categories = [...new Set(v.items.map((i) => i.category))];
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{v.name}</h1>
            <p className="mt-1 flex items-center gap-1 text-sm text-muted">
              <MapPin className="size-4" aria-hidden /> {v.locationText}
            </p>
          </div>
          <div className="flex gap-2">
            {v.isDemo && <DemoLabel>Fictional demo vendor</DemoLabel>}
            {v.salesPaused && <Badge tone="warning">Sales paused</Badge>}
          </div>
        </div>
        {v.description && <p className="mt-4 max-w-2xl text-muted">{v.description}</p>}
        {v.salesPaused && <Notice tone="warning" className="mt-4" title="This vendor has paused new orders">Existing paid orders are unaffected.</Notice>}

        {categories.map((cat) => (
          <section key={cat} aria-labelledby={`cat-${cat}`} className="mt-8">
            <h2 id={`cat-${cat}`} className="text-lg font-semibold">
              {cat}
            </h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {v.items
                .filter((i) => i.category === cat)
                .map((item) => {
                  const avail = availabilityFor(item.id);
                  const soldOut = avail !== null && avail <= 0;
                  return (
                    <Card as="li" key={item.id} className="flex flex-col p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">{item.name}</p>
                          {item.description && <p className="mt-1 text-sm text-muted">{item.description}</p>}
                        </div>
                        <p className="shrink-0 font-semibold">
                          <Money kobo={item.priceKobo} />
                        </p>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span>Prep {item.prepMinutes} min</span>
                        {avail !== null && <span>· {soldOut ? "Sold out today" : `${avail} left today`}</span>}
                        {item.allergenNote && (
                          <span className="inline-flex items-center gap-1" title={item.allergenNote}>
                            <Info className="size-3.5" aria-hidden /> Allergen note (vendor-entered, unverified)
                          </span>
                        )}
                      </div>
                      <div className="mt-3 flex justify-end">
                        <AddToCartButton
                          vendor={{ id: v.id, slug: v.slug, name: v.name }}
                          item={{ menuItemId: item.id, name: item.name, priceKobo: item.priceKobo, version: item.version }}
                          disabled={v.salesPaused || soldOut}
                          disabledReason={v.salesPaused ? "Sales paused" : soldOut ? "Sold out today" : undefined}
                        />
                      </div>
                    </Card>
                  );
                })}
            </ul>
          </section>
        ))}
        {v.items.length === 0 && <Notice tone="neutral" className="mt-6">This vendor has not published any meals yet.</Notice>}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <Card className="p-5">
          <h2 className="font-semibold">Pickup windows</h2>
          <p className="mt-1 text-xs text-muted">Availability is advisory until you reserve. Orders close {v.minLeadMinutes} min before a window starts.</p>
          {v.days.length === 0 && <p className="mt-3 text-sm text-muted">No upcoming service days published.</p>}
          {v.days.map((d) => (
            <div key={d.id} className="mt-4">
              <p className="text-sm font-medium">
                <DateWAT iso={d.slots[0]?.startAt ?? new Date(`${d.localDate}T12:00:00+01:00`)} />
                {d.serviceEvent && <Badge tone="info" className="ml-2">{d.serviceEvent}</Badge>}
              </p>
              <ul className="mt-2 grid grid-cols-2 gap-1.5 text-sm">
                {d.slots.map((s) => (
                  <li key={s.id} className={`rounded-control border px-2 py-1.5 ${s.bookable ? "border-border" : "border-border/60 text-faint"}`}>
                    <WindowWAT start={s.startAt} end={s.endAt} />
                    <span className="block text-xs text-muted">{s.bookable ? `${s.availableUnits} portions left` : s.availableUnits <= 0 ? "Full" : "Closed"}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Card>
        <Card className="p-5 text-sm">
          <h2 className="font-semibold">Pickup instructions</h2>
          <p className="mt-1 text-muted">{v.pickupInstructions || "Show your pickup code at the counter."}</p>
          <h2 className="mt-4 font-semibold">Cancellation and refund policy</h2>
          <p className="mt-1 text-muted">{v.policyText || "No specific policy published. Unpaid reservations cancel instantly; paid orders can request cancellation before preparation starts."}</p>
          <p className="mt-3 text-xs text-muted">Policy version {v.policyVersion}. Grace period after your window: {v.graceMinutes} min.</p>
        </Card>
      </aside>
    </div>
  );
}
