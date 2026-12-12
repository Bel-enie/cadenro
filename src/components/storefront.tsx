import { Info, MapPin, PartyPopper, Timer } from "lucide-react";
import { StandingChip } from "@/components/slot-standing-chip";
import {
  recommendedSlot,
  slotStanding,
  STANDING_COPY,
  standingDetail,
} from "@/lib/smart-slots";
import type { VendorPublicDto } from "@/modules/catalog";
import { AddToCartButton } from "@/components/cart/add-to-cart";
import { CategoryStrip, DishArt } from "@/components/food-art";
import {
  Badge,
  Button,
  Card,
  DateWAT,
  Money,
  Notice,
  WindowWAT,
} from "@/components/ui";

/** Public storefront body, reused by /vendors/[slug] and /app/vendors/[slug]. */
export function Storefront({ v }: { v: VendorPublicDto }) {
  const today = v.days[0];
  const availabilityFor = (itemId: string) =>
    today?.budgets.find((b) => b.menuItemId === itemId)?.availablePortions ??
    null;
  const categories = [...new Set(v.items.map((i) => i.category))];
  // Windows that have already ended are history, not choices; keep upcoming ones (including closed-for-lead-time).
  // `asOf` is the server's snapshot time for this DTO, so rendering stays pure.
  const now = new Date(v.asOf).getTime();
  const upcomingDays = v.days
    .map((d) => ({
      ...d,
      slots: d.slots.filter((s) => new Date(s.endAt).getTime() > now),
    }))
    .filter((d) => d.slots.length > 0);
  const nextSlot =
    upcomingDays[0]?.slots.find((s) => s.bookable) ?? upcomingDays[0]?.slots[0];
  const recommendedId = recommendedSlot(
    upcomingDays.flatMap((d) => d.slots),
    1,
  );
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <div>
        {/* Vendor banner */}
        <div className="grain relative overflow-hidden rounded-showcase border border-border bg-[linear-gradient(135deg,#fdf0cf_0%,#fbe6dc_60%,#fffdf8_100%)] px-6 py-6 sm:px-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <CategoryStrip categories={categories} vendorName={v.name} />
              <div>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                  {v.name}
                </h1>
                <p className="mt-1 flex items-center gap-1 text-sm text-muted">
                  <MapPin className="size-4" aria-hidden /> {v.locationText}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {v.salesPaused && <Badge tone="warning">Sales paused</Badge>}
              <Button
                href={`/app/events/new?vendor=${encodeURIComponent(v.slug)}`}
                variant="secondary"
                size="sm"
              >
                <PartyPopper className="size-4" aria-hidden /> Request event
                catering
              </Button>
            </div>
          </div>
          {v.description && (
            <p className="mt-4 max-w-2xl text-muted">{v.description}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted">
            <span className="rounded-full bg-surface px-2.5 py-1">
              {v.items.length} dishes
            </span>
            <span className="rounded-full bg-surface px-2.5 py-1">
              Orders close {v.minLeadMinutes} min before a window
            </span>
            {nextSlot && (
              <span className="rounded-full bg-surface px-2.5 py-1">
                Next pickup <DateWAT iso={nextSlot.startAt} />,{" "}
                <WindowWAT start={nextSlot.startAt} end={nextSlot.endAt} />
              </span>
            )}
          </div>
        </div>
        {v.salesPaused && (
          <Notice
            tone="warning"
            className="mt-4"
            title="This vendor has paused new orders"
          >
            Existing paid orders are unaffected.
          </Notice>
        )}

        {categories.map((cat) => (
          <section key={cat} aria-labelledby={`cat-${cat}`} className="mt-8">
            <h2 id={`cat-${cat}`} className="text-2xl font-semibold">
              {cat}
            </h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {v.items
                .filter((i) => i.category === cat)
                .map((item) => {
                  const avail = availabilityFor(item.id);
                  const soldOut = avail !== null && avail <= 0;
                  return (
                    <Card as="li" key={item.id} className="flex gap-4 p-4">
                      <DishArt
                        name={item.name}
                        category={item.category}
                        size="md"
                        className="mt-0.5"
                      />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-3">
                          <p className="font-semibold leading-snug">
                            {item.name}
                          </p>
                          <p className="shrink-0 font-semibold text-primary">
                            <Money kobo={item.priceKobo} />
                          </p>
                        </div>
                        {item.description && (
                          <p className="mt-1 text-sm text-muted">
                            {item.description}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Timer className="size-3.5" aria-hidden />{" "}
                            {item.prepMinutes} min prep
                          </span>
                          {avail !== null && (
                            <span
                              className={
                                soldOut ? "font-medium text-danger" : ""
                              }
                            >
                              {soldOut
                                ? "Sold out today"
                                : `${avail} left today`}
                            </span>
                          )}
                          {item.allergenNote && (
                            <span
                              className="inline-flex items-center gap-1"
                              title={item.allergenNote}
                            >
                              <Info className="size-3.5" aria-hidden /> Allergen
                              note (vendor-entered, unverified)
                            </span>
                          )}
                        </div>
                        <div className="mt-3 flex justify-end">
                          <AddToCartButton
                            vendor={{ id: v.id, slug: v.slug, name: v.name }}
                            item={{
                              menuItemId: item.id,
                              name: item.name,
                              priceKobo: item.priceKobo,
                              version: item.version,
                            }}
                            disabled={v.salesPaused || soldOut}
                            disabledReason={
                              v.salesPaused
                                ? "Sales paused"
                                : soldOut
                                  ? "Sold out today"
                                  : undefined
                            }
                          />
                        </div>
                      </div>
                    </Card>
                  );
                })}
            </ul>
          </section>
        ))}
        {v.items.length === 0 && (
          <Notice tone="neutral" className="mt-6">
            This vendor has not published any meals yet.
          </Notice>
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <Card className="p-5">
          <h2 className="text-xl font-semibold">Pickup windows</h2>
          <p className="mt-1 text-xs text-muted">
            Availability is advisory until you reserve. Orders close{" "}
            {v.minLeadMinutes} min before a window starts.
          </p>
          {upcomingDays.length === 0 && (
            <p className="mt-3 text-sm text-muted">
              No upcoming pickup windows published.
            </p>
          )}
          {upcomingDays.map((d) => (
            <div key={d.id} className="mt-4">
              <p className="text-sm font-medium">
                <DateWAT
                  iso={
                    d.slots[0]?.startAt ??
                    new Date(`${d.localDate}T12:00:00+01:00`)
                  }
                />
                {d.serviceEvent && (
                  <Badge tone="info" className="ml-2">
                    {d.serviceEvent}
                  </Badge>
                )}
              </p>
              <ul className="mt-2 grid grid-cols-2 gap-1.5 text-sm">
                {d.slots.map((s) => {
                  const standing = slotStanding(s, 1, recommendedId);
                  const open = STANDING_COPY[standing].selectable;
                  return (
                    <li
                      key={s.id}
                      className={`rounded-control border px-2 py-1.5 ${open ? "border-border bg-surface" : "border-border/60 text-faint"} ${standing === "recommended" ? "border-primary/50" : ""}`}
                    >
                      <WindowWAT start={s.startAt} end={s.endAt} />
                      <span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted">
                        <StandingChip standing={standing} />
                        {standingDetail(standing, s.availableUnits)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </Card>
        <Card className="p-5 text-sm">
          <h2 className="text-xl font-semibold">Pickup instructions</h2>
          <p className="mt-1 text-muted">
            {v.pickupInstructions || "Show your pickup code at the counter."}
          </p>
          <h2 className="mt-4 text-xl font-semibold">
            Cancellation and refund policy
          </h2>
          <p className="mt-1 text-muted">
            {v.policyText ||
              "No specific policy published. Unpaid reservations cancel instantly; paid orders can request cancellation before preparation starts."}
          </p>
          <p className="mt-3 text-xs text-muted">
            Policy version {v.policyVersion}. Grace period after your window:{" "}
            {v.graceMinutes} min.
          </p>
        </Card>
      </aside>
    </div>
  );
}
