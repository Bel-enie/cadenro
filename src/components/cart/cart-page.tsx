"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Minus,
  Plus,
  RefreshCw,
  Store,
  Trash2,
} from "lucide-react";
import { api, isApiError } from "@/lib/client-api";
import {
  recommendedSlot,
  slotStanding,
  STANDING_COPY,
  standingDetail,
} from "@/lib/smart-slots";
import { StandingChip } from "@/components/slot-standing-chip";
import { BrandLoader } from "@/components/brand/brand-loader";
import {
  cartSubtotalKobo,
  clearCart,
  newIdempotencyKey,
  setQuantity,
  useCart,
  writeCart,
  type Cart,
} from "@/lib/cart";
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
  type RebuildPreview,
} from "@/lib/cart-reconcile";
import { formatNaira } from "@/lib/money";
import { formatDateWAT, formatWindowWAT } from "@/lib/time";
import type { VendorCardDto, VendorPublicDto } from "@/modules/catalog";
import type { HoldResult } from "@/modules/reservations";
import { Bump } from "@/components/motion";
import { OrderSteps } from "@/components/orders/order-steps";
import { Badge, Button, Card, cn, Notice } from "@/components/ui";

type Loaded =
  | { kind: "ok"; menu: VendorPublicDto }
  | { kind: "vendor_gone"; preview: RebuildPreview | null };
type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string; code?: string }
  | { kind: "holding" };

const asCatalog = (m: VendorPublicDto): CatalogMenu => ({
  id: m.id,
  slug: m.slug,
  name: m.name,
  salesPaused: m.salesPaused,
  items: m.items,
});

/** Looks the saved cart up in the current public catalogue. Pure I/O: decisions are made by the student. */
async function loadCart(cart: Cart): Promise<Loaded> {
  const vendors = await api<VendorCardDto[]>("/api/v1/vendors");
  const found = findCartVendor(cart, vendors);
  if (found)
    return {
      kind: "ok",
      menu: await api<VendorPublicDto>(
        `/api/v1/vendors/${encodeURIComponent(found.slug)}`,
      ),
    };
  const suggestion = suggestReplacementVendor(cart, vendors);
  if (!suggestion) return { kind: "vendor_gone", preview: null };
  const menu = await api<VendorPublicDto>(
    `/api/v1/vendors/${encodeURIComponent(suggestion.slug)}`,
  );
  return {
    kind: "vendor_gone",
    preview: previewRebuild(cart, asCatalog(menu)),
  };
}

export function CartPage() {
  const cart = useCart();
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [slotId, setSlotId] = useState<string>("");
  const [reload, setReload] = useState(0);

  const vendorId = cart?.vendorId ?? null;

  useEffect(() => {
    if (!vendorId) return;
    const current = cart;
    if (!current) return;
    let cancelled = false;
    loadCart(current)
      .then((r) => {
        if (cancelled) return;
        setLoaded(r);
        setStatus({ kind: "idle" });
      })
      .catch((e: unknown) => {
        if (!cancelled)
          setStatus({
            kind: "error",
            message: isApiError(e)
              ? e.message
              : "Could not load this kitchen's menu. Check your connection and refresh.",
          });
      });
    return () => {
      cancelled = true;
    };
    // The cart object changes on every quantity tap; only a different kitchen or an explicit refresh reloads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendorId, reload]);

  const menu =
    loaded?.kind === "ok" && cart && loaded.menu.id === cart.vendorId
      ? loaded.menu
      : null;
  const review = useMemo(
    () => (cart && menu ? reviewCart(cart, asCatalog(menu)) : null),
    [cart, menu],
  );

  // Invisible bookkeeping only (same price, newer menu version or renamed link); never a price or a line.
  useEffect(() => {
    if (review?.silentUpdate) writeCart(review.silentUpdate);
  }, [review]);

  const subtotal = cartSubtotalKobo(cart);
  const portions = cart?.lines.reduce((n, l) => n + l.quantity, 0) ?? 0;
  const bookableDays = useMemo(
    () =>
      menu?.days
        .map((d) => ({ ...d, slots: d.slots.filter((s) => s.active) }))
        .filter((d) => d.slots.length) ?? [],
    [menu],
  );
  const recommendedId = useMemo(
    () =>
      recommendedSlot(
        bookableDays.flatMap((d) => d.slots),
        portions,
      ),
    [bookableDays, portions],
  );
  const windowStatus = menu ? chosenWindowStatus(slotId, menu.days) : "none";
  const chosen =
    windowStatus === "open"
      ? bookableDays.flatMap((d) => d.slots).find((s) => s.id === slotId)
      : undefined;
  const dayBudgets =
    menu?.days.find((d) => d.slots.some((s) => s.id === slotId))?.budgets ?? [];
  const budgetProblems = chosen
    ? (cart?.lines.filter((l) => {
        const b = dayBudgets.find((x) => x.menuItemId === l.menuItemId);
        return b && b.availablePortions < l.quantity;
      }) ?? [])
    : [];

  const refresh = () => {
    setStatus({ kind: "loading" });
    setReload((n) => n + 1);
  };

  async function reserve() {
    if (!cart || !menu || !chosen) return;
    setStatus({ kind: "holding" });
    try {
      const result = await api<HoldResult>("/api/v1/orders/hold", {
        method: "POST",
        idempotencyKey: newIdempotencyKey(),
        json: {
          vendorId: menu.id,
          slotId: chosen.id,
          items: cart.lines.map((l) => ({
            menuItemId: l.menuItemId,
            quantity: l.quantity,
            menuVersion: l.version,
          })),
        },
      });
      clearCart();
      router.push(`/app/checkout/${result.orderId}`);
    } catch (e) {
      if (isApiError(e)) {
        if (e.status === 401) {
          router.push(`/auth/sign-in?next=${encodeURIComponent("/app/cart")}`);
          return;
        }
        setStatus({ kind: "error", message: e.message, code: e.code });
        if (e.code === "PRICE_CHANGED" || e.code === "CAPACITY_CONFLICT")
          setReload((n) => n + 1);
      } else
        setStatus({
          kind: "error",
          message: "Something went wrong. Please try again.",
        });
    }
  }

  if (cart === undefined)
    return <p className="text-sm text-muted">Loading your cart…</p>;
  if (!cart || cart.lines.length === 0) {
    return (
      <Card className="animate-enter p-8 text-center">
        <span
          aria-hidden
          className="mx-auto grid size-12 place-items-center rounded-full bg-primary-soft text-primary"
        >
          <Store className="size-5" />
        </span>
        <p className="mt-3 font-semibold">Your cart is empty</p>
        <p className="mt-1 text-sm text-muted">
          Add meals from one kitchen, then choose when to collect them.
        </p>
        <Button href="/app/marketplace" className="mt-4">
          Find food <ArrowRight className="size-4" aria-hidden />
        </Button>
      </Card>
    );
  }

  // ---- The saved kitchen is no longer listed ------------------------------------------------------------
  if (loaded?.kind === "vendor_gone" && loaded && !menu) {
    const preview = loaded.preview;
    const rebuilt = preview ? cartFromRebuild(preview) : null;
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Card className="animate-enter p-5 sm:p-6">
          <Notice
            tone="warning"
            title={`${cart.vendorName} is not listed any more`}
          >
            This cart was saved earlier, and that kitchen listing has since been
            removed or replaced. Nothing was reserved or charged.
          </Notice>
          <h2 className="mt-5 text-sm font-semibold text-muted">
            Saved in your cart
          </h2>
          <ul className="mt-2 divide-y divide-border text-sm">
            {cart.lines.map((l) => (
              <li
                key={l.menuItemId}
                className="flex justify-between gap-3 py-2"
              >
                <span>
                  {l.quantity} × {l.name}
                </span>
                <span className="text-muted tabular">
                  {formatNaira(l.priceKobo)} each when saved
                </span>
              </li>
            ))}
          </ul>
          {preview && rebuilt && (
            <div className="mt-5 rounded-card border border-border bg-surface-2/50 p-4">
              <p className="text-sm">
                <strong>{preview.vendor.name}</strong> is listed now.{" "}
                {preview.matched.length} of your {cart.lines.length} items are
                on its current menu, at today&apos;s prices:
              </p>
              <ul className="mt-2 space-y-1 text-sm">
                {preview.matched.map(({ line, item }) => (
                  <li key={item.id} className="flex justify-between gap-3">
                    <span>
                      {line.quantity} × {item.name}
                    </span>
                    <span className="tabular">
                      {formatNaira(item.priceKobo)} each
                      {item.priceKobo !== line.priceKobo && (
                        <span className="ml-1 text-xs text-warning">
                          (was {formatNaira(line.priceKobo)})
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              {preview.unmatched.length > 0 && (
                <p className="mt-2 text-xs text-muted">
                  Not on its menu:{" "}
                  {preview.unmatched.map((l) => l.name).join(", ")}.
                </p>
              )}
              <Button className="mt-3" onClick={() => writeCart(rebuilt)}>
                Move these to {preview.vendor.name}
              </Button>
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            <Button href="/app/marketplace" variant="secondary">
              Browse kitchens
            </Button>
            <Button variant="ghost" onClick={() => clearCart()}>
              Clear saved cart
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const attention = review?.needsAttention ?? false;
  const reserveBlockedReason = !menu
    ? "Loading the kitchen's menu…"
    : menu.salesPaused
      ? "This kitchen has paused orders"
      : attention
        ? "Review the changes in your cart first"
        : !chosen
          ? "Choose a pickup time first"
          : budgetProblems.length > 0
            ? "Not enough portions left"
            : null;

  return (
    <div className="space-y-6">
      <OrderSteps current={chosen ? 2 : 1} />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Card className="animate-enter p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-muted">
                  Ordering from
                </p>
                <p className="font-semibold">
                  <Link
                    href={`/app/vendors/${menu?.slug ?? cart.vendorSlug}`}
                    className="hover:underline"
                  >
                    {menu?.name ?? cart.vendorName}
                  </Link>
                </p>
              </div>
              <button
                type="button"
                onClick={refresh}
                className="inline-flex h-9 items-center gap-1.5 rounded-control px-2 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                aria-label="Refresh prices and pickup times"
              >
                <RefreshCw
                  className={cn(
                    "size-4",
                    status.kind === "loading" && "animate-spin",
                  )}
                  aria-hidden
                />{" "}
                Refresh
              </button>
            </div>

            {menu?.salesPaused && (
              <Notice
                tone="warning"
                className="mt-3 animate-enter-fast"
                title="Orders paused"
              >
                {menu.name} has paused new orders for now. Your cart is kept;
                try again later or choose another kitchen.
              </Notice>
            )}
            {review &&
              menu &&
              (review.priceChanges > 0 || review.unavailable > 0) && (
                <div
                  role="status"
                  className="mt-3 animate-enter-fast rounded-control border border-warning/30 bg-warning-bg p-3 text-sm"
                >
                  <p className="font-medium text-ink">
                    The kitchen changed its menu since you added these.
                  </p>
                  <p className="mt-0.5 text-muted">
                    {review.priceChanges > 0 &&
                      `${review.priceChanges} price${review.priceChanges === 1 ? "" : "s"} changed. `}
                    {review.unavailable > 0 &&
                      `${review.unavailable} item${review.unavailable === 1 ? " is" : "s are"} no longer on the menu.`}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {review.priceChanges > 0 && (
                      <Button
                        size="sm"
                        onClick={() =>
                          writeCart(acceptCurrentPrices(cart, asCatalog(menu)))
                        }
                      >
                        Accept new prices
                      </Button>
                    )}
                    {review.unavailable > 0 && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          writeCart(withoutUnavailable(cart, asCatalog(menu)))
                        }
                      >
                        Remove unavailable items
                      </Button>
                    )}
                  </div>
                </div>
              )}

            <ul className="mt-4 divide-y divide-border">
              {cart.lines.map((l) => {
                const st = review?.lines.find(
                  (x) => x.line.menuItemId === l.menuItemId,
                );
                const gone = st?.status === "unavailable";
                const newPrice =
                  st?.status === "price_changed" ? st.current.priceKobo : null;
                return (
                  <li
                    key={l.menuItemId}
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-3 py-3",
                      gone && "opacity-70",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{l.name}</p>
                      <p className="text-sm text-muted">
                        {newPrice ? (
                          <>
                            <span className="line-through">
                              {formatNaira(l.priceKobo)}
                            </span>{" "}
                            <span className="font-medium text-ink">
                              {formatNaira(newPrice)}
                            </span>{" "}
                            each
                          </>
                        ) : (
                          <>{formatNaira(l.priceKobo)} each</>
                        )}
                      </p>
                      {gone && (
                        <Badge tone="warning" className="mt-1">
                          No longer on the menu
                        </Badge>
                      )}
                      {newPrice && (
                        <Badge tone="warning" className="mt-1">
                          Price changed
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {!gone && (
                        <div className="inline-flex items-center rounded-control border border-border">
                          <button
                            type="button"
                            aria-label={`Decrease ${l.name}`}
                            className="grid size-10 place-items-center rounded-l-control transition-colors hover:bg-surface-2 active:bg-surface-2"
                            onClick={() =>
                              setQuantity(l.menuItemId, l.quantity - 1)
                            }
                          >
                            <Minus className="size-4" aria-hidden />
                          </button>
                          <span
                            className="w-8 text-center text-sm font-medium tabular"
                            aria-live="polite"
                          >
                            <Bump value={l.quantity} />
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${l.name}`}
                            className="grid size-10 place-items-center rounded-r-control transition-colors hover:bg-surface-2 active:bg-surface-2 disabled:opacity-40"
                            disabled={l.quantity >= 10}
                            onClick={() =>
                              setQuantity(l.menuItemId, l.quantity + 1)
                            }
                          >
                            <Plus className="size-4" aria-hidden />
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        aria-label={`Remove ${l.name}`}
                        className="grid size-10 place-items-center rounded-control text-muted transition-colors hover:bg-surface-2 hover:text-danger"
                        onClick={() => setQuantity(l.menuItemId, 0)}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                      <span className="w-20 text-right text-sm font-medium tabular">
                        {formatNaira(BigInt(l.priceKobo) * BigInt(l.quantity))}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card className="animate-enter p-5 [animation-delay:60ms]">
            <h2 className="font-semibold">Choose a pickup time</h2>
            <p className="mt-1 text-xs text-muted">
              <span className="font-medium text-ink">Recommended</span> is the
              earliest time with room to spare for this order. Shown as of when
              this page loaded; portions are only secured once you reserve.{" "}
              {menu
                ? `Orders close ${menu.minLeadMinutes} min before a window starts.`
                : ""}
            </p>
            {!menu && status.kind !== "error" && (
              <BrandLoader compact label="Loading pickup times" />
            )}
            {windowStatus === "closed" && (
              <Notice tone="warning" className="mt-3 animate-enter-fast">
                The pickup time you picked has closed or filled up. Choose
                another one.
              </Notice>
            )}
            {menu && bookableDays.length === 0 && (
              <Notice tone="neutral" className="mt-3">
                {menu.name} has no open pickup times right now.
              </Notice>
            )}
            {bookableDays.map((d) => (
              <fieldset key={d.id} className="mt-4">
                <legend className="text-sm font-medium">
                  {formatDateWAT(d.slots[0]!.startAt)}
                  {d.serviceEvent && (
                    <Badge tone="info" className="ml-2">
                      {d.serviceEvent}
                    </Badge>
                  )}
                </legend>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {d.slots.map((s) => {
                    const standing = slotStanding(s, portions, recommendedId);
                    const disabled = !STANDING_COPY[standing].selectable;
                    const selected = slotId === s.id && windowStatus === "open";
                    return (
                      <label
                        key={s.id}
                        className={cn(
                          "flex flex-col rounded-control border px-3 py-2 text-sm transition-[background-color,border-color,box-shadow] duration-[140ms]",
                          selected
                            ? "border-primary bg-primary-soft shadow-[inset_0_0_0_1px_var(--color-primary)]"
                            : "border-border",
                          disabled
                            ? "cursor-not-allowed opacity-50"
                            : "cursor-pointer hover:border-primary/40 hover:bg-surface-2",
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="slot"
                            value={s.id}
                            disabled={disabled}
                            checked={selected}
                            onChange={() => setSlotId(s.id)}
                            className="accent-primary"
                          />
                          <span className="tabular">
                            {formatWindowWAT(s.startAt, s.endAt)}
                          </span>
                        </span>
                        <span className="ml-6 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted">
                          <StandingChip standing={standing} />
                          {standingDetail(standing, s.availableUnits)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </Card>
        </div>

        <aside className="lg:sticky lg:top-20 lg:self-start">
          <Card className="animate-enter p-5 [animation-delay:120ms]">
            <h2 className="font-semibold">Summary</h2>
            <dl className="mt-3 space-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">
                  {portions} portion{portions === 1 ? "" : "s"}
                </dt>
                <dd className="tabular">{formatNaira(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Platform fee</dt>
                <dd className="tabular">Shown at checkout</dd>
              </div>
              {chosen && (
                <div className="flex justify-between">
                  <dt className="text-muted">Pickup</dt>
                  <dd className="tabular">
                    {formatWindowWAT(chosen.startAt, chosen.endAt)}
                  </dd>
                </div>
              )}
            </dl>
            <p className="mt-3 text-xs text-muted">
              The server quotes the exact total from the kitchen&apos;s current
              prices when you reserve. You then have 10 minutes to pay.
            </p>
            {budgetProblems.length > 0 && (
              <Notice tone="warning" className="mt-3">
                Not enough portions left for:{" "}
                {budgetProblems.map((l) => l.name).join(", ")}. Reduce
                quantities or pick another day.
              </Notice>
            )}
            {status.kind === "error" && (
              <Notice
                tone={
                  status.code === "CAPACITY_CONFLICT" ||
                  status.code === "PRICE_CHANGED"
                    ? "warning"
                    : "danger"
                }
                className="mt-3 animate-enter-fast"
                title={
                  status.code === "CAPACITY_CONFLICT"
                    ? "That pickup time just filled up"
                    : status.code === "PRICE_CHANGED"
                      ? "Menu changed"
                      : undefined
                }
              >
                {status.message}
              </Notice>
            )}
            <Button
              className="mt-4 w-full"
              size="lg"
              disabled={!!reserveBlockedReason || status.kind === "holding"}
              onClick={() => void reserve()}
            >
              {status.kind === "holding" ? (
                <>
                  <RefreshCw className="size-4 animate-spin" aria-hidden />{" "}
                  Reserving…
                </>
              ) : (
                (reserveBlockedReason ?? "Reserve for 10 minutes")
              )}
            </Button>
            <button
              type="button"
              className="mt-2 w-full text-xs text-muted underline"
              onClick={() => clearCart()}
            >
              Clear cart
            </button>
          </Card>
        </aside>
      </div>
    </div>
  );
}
