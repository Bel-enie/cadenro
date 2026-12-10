"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Minus, Plus, RefreshCw, Trash2 } from "lucide-react";
import { api, isApiError } from "@/lib/client-api";
import { cartSubtotalKobo, clearCart, newIdempotencyKey, readCart, setQuantity, useCart, writeCart } from "@/lib/cart";
import { formatNaira } from "@/lib/money";
import { formatDateWAT, formatWindowWAT } from "@/lib/time";
import type { VendorPublicDto } from "@/modules/catalog";
import type { HoldResult } from "@/modules/reservations";
import { Badge, Button, Card, Notice } from "@/components/ui";

type Status = { kind: "idle" } | { kind: "loading" } | { kind: "error"; message: string; code?: string } | { kind: "holding" };

/** Loads the live menu and reconciles the stored cart with it (pure I/O; no React state). Prices here are informational; the server re-quotes on hold. */
async function loadVendor(slug: string): Promise<{ vendor: VendorPublicDto; changed: boolean }> {
  const vendor = await api<VendorPublicDto>(`/api/v1/vendors/${encodeURIComponent(slug)}`);
  const current = readCart();
  let changed = false;
  if (current) {
    const lines = current.lines
      .map((l) => {
        const item = vendor.items.find((i) => i.id === l.menuItemId);
        if (!item) {
          changed = true;
          return null;
        }
        if (item.priceKobo !== l.priceKobo || item.version !== l.version) changed = true;
        return { ...l, name: item.name, priceKobo: item.priceKobo, version: item.version };
      })
      .filter((l): l is NonNullable<typeof l> => l !== null);
    if (changed) writeCart({ ...current, lines });
  }
  return { vendor, changed };
}

const loadError = (e: unknown): Status => ({ kind: "error", message: isApiError(e) ? e.message : "Could not load the vendor." });

export function CartPage() {
  const cart = useCart();
  const router = useRouter();
  const [vendor, setVendor] = useState<VendorPublicDto | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [slotId, setSlotId] = useState<string>("");
  const [priceNotice, setPriceNotice] = useState<string | null>(null);

  const vendorSlug = cart?.vendorSlug ?? null;
  const lineCount = cart?.lines.length ?? 0;

  const applyLoaded = useCallback(({ vendor: v, changed }: { vendor: VendorPublicDto; changed: boolean }) => {
    setVendor(v);
    if (changed) setPriceNotice("The vendor updated this menu. Prices and items in your cart were refreshed; please review before reserving.");
    setStatus({ kind: "idle" });
  }, []);

  useEffect(() => {
    if (!vendorSlug) return;
    let cancelled = false;
    loadVendor(vendorSlug)
      .then((r) => {
        if (!cancelled) applyLoaded(r);
      })
      .catch((e: unknown) => {
        if (!cancelled) setStatus(loadError(e));
      });
    return () => {
      cancelled = true;
    };
  }, [vendorSlug, lineCount, applyLoaded]);

  const refresh = useCallback(() => {
    if (!vendorSlug) return;
    setStatus({ kind: "loading" });
    loadVendor(vendorSlug).then(applyLoaded).catch((e: unknown) => setStatus(loadError(e)));
  }, [vendorSlug, applyLoaded]);

  const subtotal = cartSubtotalKobo(cart);
  const portions = cart?.lines.reduce((n, l) => n + l.quantity, 0) ?? 0;
  const bookableDays = useMemo(() => vendor?.days.map((d) => ({ ...d, slots: d.slots.filter((s) => s.active) })).filter((d) => d.slots.length) ?? [], [vendor]);
  const chosen = bookableDays.flatMap((d) => d.slots).find((s) => s.id === slotId);
  const todayBudgets = vendor?.days.find((d) => d.slots.some((s) => s.id === slotId))?.budgets ?? [];
  const budgetProblems = cart?.lines.filter((l) => {
    const b = todayBudgets.find((x) => x.menuItemId === l.menuItemId);
    return b && b.availablePortions < l.quantity;
  }) ?? [];

  async function reserve() {
    if (!cart || !vendor || !chosen) return;
    setStatus({ kind: "holding" });
    try {
      const result = await api<HoldResult>("/api/v1/orders/hold", {
        method: "POST",
        idempotencyKey: newIdempotencyKey(),
        json: { vendorId: vendor.id, slotId: chosen.id, items: cart.lines.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity, menuVersion: l.version })) },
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
        if (e.code === "PRICE_CHANGED" || e.code === "CAPACITY_CONFLICT") refresh();
      } else setStatus({ kind: "error", message: "Something went wrong. Please try again." });
    }
  }

  if (cart === undefined) return <p className="text-sm text-muted">Loading your cart…</p>;
  if (!cart || cart.lines.length === 0) {
    return (
      <Card className="p-8 text-center">
        <p className="font-semibold">Your cart is empty</p>
        <p className="mt-1 text-sm text-muted">Add meals from one vendor to reserve a pickup window.</p>
        <Button href="/app/marketplace" className="mt-4">
          Browse the marketplace
        </Button>
      </Card>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted">Ordering from</p>
              <p className="font-semibold">
                <Link href={`/app/vendors/${cart.vendorSlug}`} className="hover:underline">
                  {cart.vendorName}
                </Link>
              </p>
            </div>
            <button type="button" onClick={refresh} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink" aria-label="Refresh prices and availability">
              <RefreshCw className={`size-4 ${status.kind === "loading" ? "animate-spin" : ""}`} aria-hidden /> Refresh
            </button>
          </div>
          {priceNotice && (
            <Notice tone="warning" className="mt-3">
              {priceNotice}
            </Notice>
          )}
          <ul className="mt-4 divide-y divide-border">
            {cart.lines.map((l) => (
              <li key={l.menuItemId} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{l.name}</p>
                  <p className="text-sm text-muted">{formatNaira(l.priceKobo)} each</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-control border border-border">
                    <button type="button" aria-label={`Decrease ${l.name}`} className="grid size-9 place-items-center hover:bg-surface-2" onClick={() => setQuantity(l.menuItemId, l.quantity - 1)}>
                      <Minus className="size-4" aria-hidden />
                    </button>
                    <span className="w-8 text-center text-sm tabular" aria-live="polite">
                      {l.quantity}
                    </span>
                    <button type="button" aria-label={`Increase ${l.name}`} className="grid size-9 place-items-center hover:bg-surface-2 disabled:opacity-40" disabled={l.quantity >= 10} onClick={() => setQuantity(l.menuItemId, l.quantity + 1)}>
                      <Plus className="size-4" aria-hidden />
                    </button>
                  </div>
                  <button type="button" aria-label={`Remove ${l.name}`} className="grid size-9 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-danger" onClick={() => setQuantity(l.menuItemId, 0)}>
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                  <span className="w-20 text-right text-sm font-medium tabular">{formatNaira(BigInt(l.priceKobo) * BigInt(l.quantity))}</span>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold">Choose a pickup window</h2>
          <p className="mt-1 text-xs text-muted">Availability is live but advisory; your portions are only secured once you reserve. {vendor ? `Orders close ${vendor.minLeadMinutes} min before a window starts.` : ""}</p>
          {status.kind === "loading" && !vendor && <p className="mt-3 text-sm text-muted">Loading windows…</p>}
          {vendor && bookableDays.length === 0 && <Notice tone="neutral" className="mt-3">This vendor has no open pickup windows right now.</Notice>}
          {bookableDays.map((d) => (
            <fieldset key={d.id} className="mt-4">
              <legend className="text-sm font-medium">
                {formatDateWAT(d.slots[0]!.startAt)}
                {d.serviceEvent && <Badge tone="info" className="ml-2">{d.serviceEvent}</Badge>}
              </legend>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {d.slots.map((s) => {
                  const enough = s.availableUnits >= portions;
                  const disabled = !s.bookable || !enough;
                  return (
                    <label key={s.id} className={`flex cursor-pointer flex-col rounded-control border px-3 py-2 text-sm ${slotId === s.id ? "border-primary bg-primary-soft" : "border-border"} ${disabled ? "cursor-not-allowed opacity-50" : "hover:bg-surface-2"}`}>
                      <span className="flex items-center gap-2">
                        <input type="radio" name="slot" value={s.id} disabled={disabled} checked={slotId === s.id} onChange={() => setSlotId(s.id)} className="accent-primary" />
                        <span className="tabular">{formatWindowWAT(s.startAt, s.endAt)}</span>
                      </span>
                      <span className="ml-6 text-xs text-muted">{!s.bookable ? (s.availableUnits <= 0 ? "Full" : "Closed") : enough ? `${s.availableUnits} left` : `Only ${s.availableUnits} left`}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </Card>
      </div>

      <aside className="lg:sticky lg:top-20 lg:self-start">
        <Card className="p-5">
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
          </dl>
          <p className="mt-3 text-xs text-muted">The exact total is quoted by the server when you reserve, from the vendor&apos;s current prices. Payment happens next, with the reservation held for 10 minutes.</p>
          {chosen && budgetProblems.length > 0 && (
            <Notice tone="warning" className="mt-3">
              Not enough portions left for: {budgetProblems.map((l) => l.name).join(", ")}. Reduce quantities or pick another day.
            </Notice>
          )}
          {status.kind === "error" && (
            <Notice tone={status.code === "CAPACITY_CONFLICT" || status.code === "PRICE_CHANGED" ? "warning" : "danger"} className="mt-3" title={status.code === "CAPACITY_CONFLICT" ? "That window just filled up" : status.code === "PRICE_CHANGED" ? "Menu changed" : undefined}>
              {status.message}
            </Notice>
          )}
          <Button className="mt-4 w-full" size="lg" disabled={!chosen || status.kind === "holding" || budgetProblems.length > 0} onClick={() => void reserve()}>
            {status.kind === "holding" ? "Reserving…" : chosen ? "Reserve for 10 minutes" : "Choose a window first"}
          </Button>
          <button type="button" className="mt-2 w-full text-xs text-muted underline" onClick={() => clearCart()}>
            Clear cart
          </button>
        </Card>
      </aside>
    </div>
  );
}
