import Link from "next/link";
import { CircleCheckBig, Clock3, Hourglass } from "lucide-react";
import { DishArt } from "@/components/food-art";
import { cn, Money, StateBadge } from "@/components/ui";
import { VendorOrderActions } from "@/components/vendor/order-actions";
import { MANAGERS, type VendorRole } from "@/lib/auth";
import { formatTimeWAT, formatWindowWAT } from "@/lib/time";
import type { OrderDto } from "@/modules/orders";
import { sinceLabel } from "@/modules/orders/board";

const AVATAR_TONES = [
  "bg-primary-soft text-primary-dark",
  "bg-accent-soft text-[#7a5300]",
  "bg-[#e3efe6] text-[#24613a]",
  "bg-[#e6ecf6] text-[#2f4f86]",
];

function avatarTone(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length]!;
}

/** One line under the customer's name: where this order is in its life, measured from recorded times. */
function stageLine(o: OrderDto, now: number): string {
  if (o.fulfillmentState === "COLLECTED" && o.collectedAt)
    return `Collected ${formatTimeWAT(o.collectedAt)} WAT`;
  if (o.fulfillmentState === "READY" && o.readyAt)
    return `Ready ${sinceLabel(o.readyAt, now)}`;
  if (o.fulfillmentState === "PREPARING" && o.preparingAt)
    return `Cooking since ${formatTimeWAT(o.preparingAt)} WAT`;
  if (o.paymentState === "VERIFIED" && o.verifiedAt)
    return `Paid ${sinceLabel(o.verifiedAt, now)}`;
  if (o.holdLive && o.holdExpiresAt)
    return `Unpaid hold until ${formatTimeWAT(o.holdExpiresAt)} WAT`;
  return `Placed ${sinceLabel(o.createdAt, now)}`;
}

function Chip({
  icon: Icon,
  children,
  className,
}: {
  icon?: typeof Clock3;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-2 px-2.5 text-xs font-medium text-ink/80",
        className,
      )}
    >
      {Icon && <Icon className="size-3.5 text-muted" aria-hidden />}
      {children}
    </span>
  );
}

const SHOWN_ITEMS = 3;

/**
 * Orders-overview card. Three sections side by side from laptop width (who and when | what | total and the next
 * step), divided by hairlines that run the full height of the card; on phones they stack with horizontal hairlines.
 * Every number comes from the order itself; the buttons are the real kitchen actions for the viewer's role.
 */
export function OrderCard({
  order: o,
  vendorId,
  role,
  back,
  now,
  focused = false,
}: {
  order: OrderDto;
  vendorId: string;
  role: VendorRole;
  back: string;
  now: number;
  focused?: boolean;
}) {
  const name = o.customerLabel || "Customer";
  const extra = o.items.length - SHOWN_ITEMS;
  const unpaid = o.paymentState !== "VERIFIED";
  return (
    <article
      id={`order-${o.id}`}
      aria-labelledby={`order-${o.id}-ref`}
      className={cn(
        "scroll-mt-28 overflow-hidden rounded-[20px] border bg-surface shadow-card transition-[border-color,box-shadow] duration-[140ms] hover:border-ink/20",
        focused
          ? "border-primary ring-4 ring-primary/10"
          : unpaid
            ? "border-dashed border-border"
            : "border-border",
      )}
    >
      <div className="grid divide-y divide-border lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.45fr)_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
        <section className="flex flex-col gap-4 p-5">
          <div>
            <div className="flex items-center justify-between gap-3">
              <Link
                id={`order-${o.id}-ref`}
                href={`/vendor/orders/${o.id}`}
                className="min-w-0 truncate font-mono text-[15px] font-semibold tracking-tight text-ink transition-colors hover:text-primary"
              >
                #{o.publicReference}
              </Link>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <Chip icon={Clock3}>
                {formatWindowWAT(o.promisedStart, o.promisedEnd).replace(
                  " WAT",
                  "",
                )}
              </Chip>
              <StateBadge display={o.display} />
              {o.kind === "EVENT" &&
                (o.eventRequestId && MANAGERS.includes(role) ? (
                  <Link
                    href={`/vendor/events/${o.eventRequestId}`}
                    className="inline-flex h-7 items-center rounded-full bg-accent-soft px-2.5 text-xs font-semibold text-[#7a5300] hover:underline"
                  >
                    Event booking
                  </Link>
                ) : (
                  <Chip className="bg-accent-soft font-semibold text-[#7a5300]">
                    Event booking
                  </Chip>
                ))}
            </div>
          </div>
          <div className="mt-auto flex items-center gap-3">
            <span
              aria-hidden
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold",
                avatarTone(name),
              )}
            >
              {name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="truncate text-xs text-muted">{stageLine(o, now)}</p>
            </div>
          </div>
        </section>

        <section className="p-5" aria-label="Items">
          <ul className="flex flex-col gap-3">
            {o.items.slice(0, SHOWN_ITEMS).map((i) => (
              <li key={i.id} className="flex items-center gap-3">
                <span className="block size-12 shrink-0 rounded-full shadow-[0_8px_14px_-10px_rgb(43_26_16/0.6)]">
                  <DishArt name={i.name} size="fill" className="rounded-full" />
                </span>
                <p className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {i.name}
                  </span>
                  <span className="text-xs text-muted">
                    <span className="tabular">{i.quantity}</span> ×{" "}
                    <Money kobo={i.unitPriceKobo} />
                  </span>
                </p>
                <Money
                  kobo={i.lineTotalKobo}
                  className="shrink-0 text-sm font-medium"
                />
              </li>
            ))}
          </ul>
          {extra > 0 && (
            <Link
              href={`/vendor/orders/${o.id}`}
              className="mt-3 inline-block text-xs font-medium text-primary hover:underline"
            >
              +{extra} more item{extra === 1 ? "" : "s"}
            </Link>
          )}
        </section>

        <section className="flex flex-col gap-4 bg-surface-2/35 p-5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-muted">Total</span>
            <Money
              kobo={o.totalKobo}
              className="text-xl font-semibold tracking-tight"
            />
          </div>
          <div className="mt-auto">
            {o.fulfillmentState === "COLLECTED" ? (
              <p className="flex items-center gap-2 text-xs font-medium text-[#24613a]">
                <CircleCheckBig className="size-4" aria-hidden />
                Handed over
                {o.collectedAt
                  ? ` at ${formatTimeWAT(o.collectedAt)} WAT`
                  : ""}{" "}
                with the student’s code
              </p>
            ) : unpaid ? (
              <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
                <Hourglass className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                Not paid yet. Nothing to cook until Cadenro verifies the
                payment; the hold is an estimate only.
              </p>
            ) : (
              <VendorOrderActions
                order={o}
                vendorId={vendorId}
                role={role}
                back={back}
                variant="card"
              />
            )}
          </div>
        </section>
      </div>
    </article>
  );
}
