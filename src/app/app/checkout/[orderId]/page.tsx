import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CheckoutPanel } from "@/components/orders/checkout-panel";
import { OrderLive } from "@/components/orders/order-live";
import { CancelOrderButton } from "@/components/orders/student-actions";
import { Badge, Card, DateWAT, DemoLabel, Money, Notice, WindowWAT } from "@/components/ui";
import { config } from "@/lib/config";
import { requireContext } from "@/lib/session";
import { getOrderForStudent, paymentModeLabel } from "@/modules/orders";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const ctx = await requireContext(`/app/checkout/${orderId}`);
  const order = await getOrderForStudent(ctx.user.id, orderId);
  if (!order) notFound();
  if (order.paymentState === "VERIFIED") redirect(`/app/orders/${order.id}`);
  const mock = config().PAYMENT_MODE === "mock";
  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/app/orders/${order.id}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Order {order.publicReference}
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Checkout</h1>
      {mock && (
        <Notice tone="warning" className="mt-3">
          <DemoLabel>Mock payments</DemoLabel> No real money moves in this environment. The checkout page is a simulated provider used to demonstrate the verified-payment flow.
        </Notice>
      )}
      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_320px]">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold">{order.vendor.name}</p>
              <p className="text-sm text-muted">
                <DateWAT iso={order.promisedStart} />, <WindowWAT start={order.promisedStart} end={order.promisedEnd} />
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
                <td className="pt-2">Total to pay</td>
                <td className="pt-2 text-right tabular">
                  <Money kobo={order.totalKobo} />
                </td>
              </tr>
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted">Quoted by the server from the vendor&apos;s current prices in Nigerian naira. The fee line is always shown separately.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {order.canCancelUnpaid && <CancelOrderButton orderId={order.id} paid={false} />}
            <OrderLive orderId={order.id} version={order.version} paymentState={order.paymentState} fulfillmentState={order.fulfillmentState} holdLive={order.holdLive} pollVerify />
          </div>
        </Card>
        <div>
          <CheckoutPanel order={order} providerLabel={paymentModeLabel()} />
        </div>
      </div>
    </div>
  );
}
