"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { api, isApiError } from "@/lib/client-api";
import { newIdempotencyKey } from "@/lib/cart";
import type { CheckoutDto } from "@/modules/payments/checkout";
import type { OrderDto } from "@/modules/orders";
import { Button, Money, Notice } from "@/components/ui";

function useCountdown(iso: string | null) {
  const [left, setLeft] = useState(() =>
    iso ? new Date(iso).getTime() - Date.now() : 0,
  );
  useEffect(() => {
    if (!iso) return;
    const t = window.setInterval(
      () => setLeft(new Date(iso).getTime() - Date.now()),
      1000,
    );
    return () => window.clearInterval(t);
  }, [iso]);
  return Math.max(0, left);
}

export function CheckoutPanel({
  order,
  providerLabel,
}: {
  order: OrderDto;
  providerLabel: string;
}) {
  const router = useRouter();
  const left = useCountdown(order.holdExpiresAt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(
    null,
  );
  const mm = Math.floor(left / 60000);
  const ss = Math.floor((left % 60000) / 1000);
  const expired = left <= 0;
  const pending = order.paymentState === "PENDING";
  const provider = providerLabel.replace(/ \(.*\)$/, "");

  useEffect(() => {
    if (expired) router.refresh();
  }, [expired, router]);

  async function pay() {
    setBusy(true);
    setError(null);
    const storageKey = `cadenro.checkout.${order.id}`;
    const key =
      window.sessionStorage.getItem(storageKey) ?? newIdempotencyKey();
    window.sessionStorage.setItem(storageKey, key);
    try {
      const c = await api<CheckoutDto>(`/api/v1/orders/${order.id}/checkout`, {
        method: "POST",
        idempotencyKey: key,
      });
      if (c.checkoutUrl) {
        window.location.assign(c.checkoutUrl);
        return;
      }
      setError({
        message:
          "The provider did not return a checkout page. Please try again.",
      });
    } catch (e) {
      if (isApiError(e)) {
        if (e.code === "PAYMENT_UNCERTAIN" || e.code === "PROVIDER_UNAVAILABLE")
          window.sessionStorage.removeItem(storageKey);
        setError({ message: e.message, code: e.code });
        if (e.code === "HOLD_EXPIRED" || e.code === "INVALID_TRANSITION")
          router.refresh();
      } else setError({ message: "Something went wrong. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  if (!order.canCheckout) {
    return (
      <Notice
        tone={order.paymentState === "PENDING" ? "info" : "warning"}
        title={order.display.label}
      >
        {order.display.description}
      </Notice>
    );
  }

  return (
    <div className="space-y-4">
      <div
        className={`rounded-card border p-4 transition-colors duration-[320ms] ${left < 120000 ? "border-warning/40 bg-warning-bg" : "border-border bg-surface"}`}
        role="timer"
        aria-live="off"
      >
        <p className="text-xs uppercase tracking-wide text-muted">
          Reservation held for
        </p>
        <p className="text-3xl font-semibold tabular">
          {expired ? "0:00" : `${mm}:${String(ss).padStart(2, "0")}`}
        </p>
        <p className="mt-1 text-xs text-muted">
          Your portions and pickup window are locked until then. Pay before the
          timer ends to keep them.
        </p>
      </div>
      {error && (
        <Notice
          tone={
            error.code === "PROVIDER_UNAVAILABLE" ||
            error.code === "PAYMENT_UNCERTAIN"
              ? "warning"
              : "danger"
          }
          title={
            error.code === "PROVIDER_UNAVAILABLE"
              ? "Payment provider unavailable"
              : error.code === "PAYMENT_UNCERTAIN"
                ? "We could not confirm the checkout was created"
                : undefined
          }
        >
          {error.message}
        </Notice>
      )}
      {pending && (
        <Notice tone="info" title="Payment started">
          We are checking it with {provider}; this page updates on its own. If
          you closed the payment page before paying, reopen it below. It is the
          same payment, not a second one.
        </Notice>
      )}
      <Button
        size="lg"
        variant={pending ? "secondary" : "primary"}
        className="w-full"
        disabled={busy || expired}
        onClick={() => void pay()}
      >
        {busy ? (
          <>
            <LoaderCircle aria-hidden className="size-5 animate-spin" /> Opening
            checkout…
          </>
        ) : pending ? (
          <>Reopen the {provider} payment page</>
        ) : (
          <>
            Pay <Money kobo={order.totalKobo} /> with {provider}
          </>
        )}
      </Button>
      <p className="flex items-start gap-2 text-xs text-muted">
        <ShieldCheck
          className="mt-0.5 size-4 shrink-0 text-primary"
          aria-hidden
        />
        After you pay, we confirm the payment directly with the provider before
        marking your order paid. Returning to this app or showing a screenshot
        is never enough on its own.
      </p>
    </div>
  );
}
