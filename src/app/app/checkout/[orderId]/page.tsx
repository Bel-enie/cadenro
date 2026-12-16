import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CheckoutPanel } from "@/components/orders/checkout-panel";
import { OrderLive } from "@/components/orders/order-live";
import { OrderSteps } from "@/components/orders/order-steps";
import { CancelOrderButton } from "@/components/orders/student-actions";
import {
  Badge,
  Card,
  DateWAT,
  DemoLabel,
  Money,
  Notice,
  WindowWAT,
} from "@/components/ui";
import { config } from "@/lib/config";
import { requireContext } from "@/lib/session";
import { getOrderForStudent, paymentModeLabel } from "@/modules/orders";
import { NOVAC_TEST_CARD } from "@/modules/payments/novac-provider";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const ctx = await requireContext(`/app/checkout/${orderId}`);
  const order = await getOrderForStudent(ctx.user.id, orderId);
  if (!order) notFound();
  if (order.paymentState === "VERIFIED") redirect(`/app/orders/${order.id}`);
  const mode = config().PAYMENT_MODE;
  const mock = mode === "mock";
  const sandbox = mode === "novac_sandbox";
  // A cancelled or expired order is no longer payable: say so instead of asking for payment.
  const payable = order.canCheckout || order.paymentState === "PENDING";
  const heading = order.fulfillmentState === "CANCELLED"
    ? "Order cancelled"
    : !payable
      ? "Reservation ended"
      : order.paymentState === "PENDING"
        ? "Confirming your payment"
        : "Pay for your order";
  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href={`/app/orders/${order.id}`}
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden /> Order{" "}
        {order.publicReference}
      </Link>
      {payable && <OrderSteps current={2} className="mb-4" />}
      <h1 className="text-2xl font-semibold tracking-tight">{heading}</h1>
      {mock && payable && (
        <Notice tone="warning" className="mt-3">
          <DemoLabel>Simulated payments</DemoLabel> Checkout uses Cadenro&apos;s
          built-in payment simulator. No money moves.
        </Notice>
      )}
      {sandbox && order.canCheckout && (
        <Notice tone="info" className="mt-3">
          <Badge tone="info">Test payments</Badge> This checkout runs on
          Novac&apos;s test environment, so no real money is charged. We still
          confirm every result with Novac before your order counts as paid.
          Live payments are not available to Cadenro yet; we will switch them on
          as soon as they are.
          <p className="mt-2 text-xs">
            Test card from Novac&apos;s documentation:{" "}
            <span className="font-mono">{NOVAC_TEST_CARD.number}</span>, expiry{" "}
            {NOVAC_TEST_CARD.expiry}, CVC {NOVAC_TEST_CARD.cvc}, PIN{" "}
            {NOVAC_TEST_CARD.pin}, OTP {NOVAC_TEST_CARD.otp}.
          </p>
        </Notice>
      )}
      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_320px]">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold">{order.vendor.name}</p>
              <p className="text-sm text-muted">
                <DateWAT iso={order.promisedStart} />,{" "}
                <WindowWAT
                  start={order.promisedStart}
                  end={order.promisedEnd}
                />
              </p>
            </div>
            <Badge tone={order.display.tone}>{order.display.label}</Badge>
          </div>
          <table className="mt-4 w-full text-sm">
            <tbody>
              {order.items.map((i) => (
                <tr key={i.id} className="border-b border-border/70">
                  <td className="py-2">
                    {i.quantity} × {i.name}
                  </td>
                  <td className="py-2 text-right tabular">
                    <Money kobo={i.lineTotalKobo} />
                  </td>
                </tr>
              ))}
              <tr>
                <td className="pt-2 text-muted">Subtotal</td>
                <td className="pt-2 text-right tabular">
                  <Money kobo={order.subtotalKobo} />
                </td>
              </tr>
              <tr>
                <td className="text-muted">Platform fee</td>
                <td className="text-right tabular">
                  <Money kobo={order.feeKobo} />
                </td>
              </tr>
              <tr className="text-base font-semibold">
                <td className="pt-2">{payable ? "Total to pay" : "Order total"}</td>
                <td className="pt-2 text-right tabular">
                  <Money kobo={order.totalKobo} />
                </td>
              </tr>
            </tbody>
          </table>
          {!payable && (
            <p className="mt-3 text-sm">
              <Link href="/marketplace" className="font-medium text-primary underline-offset-2 hover:underline">
                Browse meals
              </Link>{" "}
              to start a new order.
            </p>
          )}
          <p className="mt-3 text-xs text-muted">
            Quoted by the server from the vendor&apos;s current prices in
            Nigerian naira. The fee line is always shown separately.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {order.canCancelUnpaid && (
              <CancelOrderButton orderId={order.id} paid={false} />
            )}
            <OrderLive
              orderId={order.id}
              version={order.version}
              paymentState={order.paymentState}
              fulfillmentState={order.fulfillmentState}
              holdLive={order.holdLive}
              pollVerify
            />
          </div>
        </Card>
        <div>
          <CheckoutPanel order={order} providerLabel={paymentModeLabel()} />
        </div>
      </div>
    </div>
  );
}
