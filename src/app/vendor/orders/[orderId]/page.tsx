import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AutoRefresh } from "@/components/auto-refresh";
import { Flash } from "@/components/flash";
import { OrderDetail } from "@/components/orders/order-detail";
import { VendorOrderActions } from "@/components/vendor/order-actions";
import { Card } from "@/components/ui";
import { vendorPage } from "@/lib/vendor-page";
import { getOrderForVendor } from "@/modules/orders";

export const metadata: Metadata = { title: "Order" };

export default async function VendorOrderPage({ params, searchParams }: { params: Promise<{ orderId: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { orderId } = await params;
  const sp = await searchParams;
  const { m } = await vendorPage(`/vendor/orders/${orderId}`);
  const order = await getOrderForVendor(m.vendorId, orderId);
  if (!order) notFound();
  return (
    <div>
      <Link href="/vendor/orders" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Orders
      </Link>
      <Flash ok={sp.ok} error={sp.error} />
      <AutoRefresh seconds={20} />
      <OrderDetail
        order={order}
        viewer="vendor"
        actions={<VendorOrderActions order={order} vendorId={m.vendorId} role={m.role} back={`/vendor/orders/${order.id}`} />}
        aside={
          <Card className="p-5 text-sm">
            <h2 className="font-semibold">At a glance</h2>
            <dl className="mt-2 space-y-1">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Payment</dt>
                <dd>{order.paymentState.toLowerCase()}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Capacity</dt>
                <dd>{order.allocationState.toLowerCase()}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Kitchen</dt>
                <dd>{order.fulfillmentState.replace(/_/g, " ").toLowerCase()}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Refund</dt>
                <dd>{order.refundState.toLowerCase()}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Record version</dt>
                <dd className="tabular">{order.version}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted">Four independent states, each with its own audited transitions. Customer identity is limited to a first name; the pickup code never carries personal data.</p>
          </Card>
        }
      />
    </div>
  );
}
