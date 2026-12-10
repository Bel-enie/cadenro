import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { OrderDetail } from "@/components/orders/order-detail";
import { OrderLive } from "@/components/orders/order-live";
import { OrderSteps } from "@/components/orders/order-steps";
import { PickupCode } from "@/components/orders/pickup-code";
import { CancelOrderButton } from "@/components/orders/student-actions";
import { Button, Card, Notice } from "@/components/ui";
import { requireContext } from "@/lib/session";
import { getOrderForStudent } from "@/modules/orders";

export const metadata: Metadata = { title: "Order" };

export default async function StudentOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { orderId } = await params;
  const { from } = await searchParams;
  const ctx = await requireContext(`/app/orders/${orderId}`);
  const order = await getOrderForStudent(ctx.user.id, orderId);
  if (!order) notFound();
  const paid = order.paymentState === "VERIFIED";
  const step = order.fulfillmentState === "COLLECTED" ? 4 : paid ? 3 : 2;
  const stopped =
    ["CANCELLED", "NO_SHOW"].includes(order.fulfillmentState) ||
    (!paid && !order.holdLive);
  return (
    <div>
      <Link
        href="/app/orders"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden /> Orders
      </Link>
      {!stopped && <OrderSteps current={step} className="mb-4" />}
      {from === "checkout" && order.paymentState === "PENDING" && (
        <Notice
          tone="info"
          className="mb-4"
          title="Thanks, we are confirming your payment"
        >
          Returning from checkout does not mark an order paid. The server checks
          directly with the provider; this usually takes a few seconds.
        </Notice>
      )}
      <OrderDetail
        order={order}
        viewer="student"
        actions={
          <>
            {order.canCheckout && (
              <Button href={`/app/checkout/${order.id}`}>
                Continue to payment
              </Button>
            )}
            {(order.canCancelUnpaid || order.canRequestCancellation) && (
              <CancelOrderButton orderId={order.id} paid={paid} />
            )}
            <OrderLive
              orderId={order.id}
              version={order.version}
              paymentState={order.paymentState}
              fulfillmentState={order.fulfillmentState}
              holdLive={order.holdLive}
              pollVerify
            />
          </>
        }
        aside={
          order.hasPickupCode ? (
            <PickupCode orderId={order.id} />
          ) : (
            <Card className="p-5 text-sm">
              <h2 className="font-semibold">Pickup code</h2>
              <p className="mt-1 text-muted">
                {paid
                  ? "Your code appears here as soon as the kitchen marks the order ready. You will also get an alert."
                  : "Available after payment is confirmed and the kitchen marks your order ready."}
              </p>
            </Card>
          )
        }
      />
    </div>
  );
}
