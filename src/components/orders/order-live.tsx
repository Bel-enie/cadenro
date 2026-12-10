"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { api } from "@/lib/client-api";
import type { OrderDto } from "@/modules/orders";

/**
 * Keeps an order page current without a websocket: while the order is in a moving state, poll the server and
 * refresh the server-rendered page when the version changes. While payment is pending, also ask the server
 * to re-verify with the provider (the server decides; the client never asserts success).
 */
export function OrderLive({
  orderId,
  version,
  paymentState,
  fulfillmentState,
  holdLive,
  pollVerify,
}: {
  orderId: string;
  version: number;
  paymentState: string;
  fulfillmentState: string;
  holdLive: boolean;
  pollVerify: boolean;
}) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const lastVersion = useRef(version);
  const moving =
    paymentState === "PENDING" ||
    (paymentState !== "VERIFIED" && holdLive) ||
    (paymentState === "VERIFIED" &&
      (fulfillmentState === "NOT_STARTED" ||
        fulfillmentState === "PREPARING" ||
        fulfillmentState === "READY"));

  useEffect(() => {
    lastVersion.current = version;
  }, [version]);

  useEffect(() => {
    if (!moving) return;
    let stopped = false;
    const verifyEvery = paymentState === "PENDING" && pollVerify ? 4000 : 0;
    const readEvery =
      paymentState === "PENDING"
        ? 4000
        : fulfillmentState === "READY"
          ? 15000
          : 8000;
    let tick = 0;
    const timer = window.setInterval(async () => {
      if (stopped || document.visibilityState === "hidden") return;
      tick++;
      try {
        let order: OrderDto | null;
        if (
          verifyEvery &&
          tick % Math.max(1, Math.round(verifyEvery / readEvery)) === 0
        ) {
          setChecking(true);
          const r = await api<{ order: OrderDto | null }>(
            `/api/v1/orders/${orderId}/verify`,
            { method: "POST" },
          );
          order = r.order;
        } else order = await api<OrderDto>(`/api/v1/orders/${orderId}`);
        if (order && order.version !== lastVersion.current) {
          lastVersion.current = order.version;
          router.refresh();
        }
      } catch {
        /* transient; keep polling */
      } finally {
        setChecking(false);
      }
    }, readEvery);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [moving, orderId, paymentState, fulfillmentState, pollVerify, router]);

  if (!moving) return null;
  return (
    <p
      className="inline-flex items-center gap-1.5 text-xs text-muted"
      aria-live="polite"
    >
      {paymentState === "PENDING" && (
        <LoaderCircle
          aria-hidden
          className="size-3.5 animate-spin text-primary"
        />
      )}
      {paymentState === "PENDING"
        ? checking
          ? "Checking with the payment provider…"
          : "Waiting for payment confirmation. This page updates automatically."
        : "This page updates automatically."}
    </p>
  );
}
