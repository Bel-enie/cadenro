import { NextResponse } from "next/server";
import { requireApiUser, route } from "@/lib/api";
import { MANAGERS, requireVendorRole } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { localDateWAT } from "@/lib/time";
import { toCsv } from "@/modules/analytics";
import { listVendorOrders } from "@/modules/orders";

export const dynamic = "force-dynamic";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET ?date=YYYY-MM-DD — one service day's orders for managers (the "Export" button on the orders overview).
 * Customers appear by first name only, as on screen; no email, phone or pickup code is exported.
 * Formula-injection safe (see toCsv). Money stays in integer kobo.
 */
export const GET = route<{ vendorId: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const { vendorId } = await params;
  await requireVendorRole(user.id, vendorId, MANAGERS);
  const date = new URL(req.url).searchParams.get("date") ?? localDateWAT();
  if (!DATE.test(date))
    throw new DomainError("VALIDATION_ERROR", "date must be YYYY-MM-DD.");
  const orders = await listVendorOrders(vendorId, date, "all", 200);
  const csv = toCsv(
    orders.map((o) => ({
      order_reference: o.publicReference,
      customer_first_name: o.customerLabel,
      pickup_start_utc: o.promisedStart,
      pickup_end_utc: o.promisedEnd,
      items: o.items.map((i) => `${i.quantity} x ${i.name}`).join("; "),
      total_kobo: o.totalKobo,
      payment_state: o.paymentState,
      allocation_state: o.allocationState,
      fulfilment_state: o.fulfillmentState,
      refund_state: o.refundState,
      verified_at_utc: o.verifiedAt,
      preparing_at_utc: o.preparingAt,
      ready_at_utc: o.readyAt,
      collected_at_utc: o.collectedAt,
      data_mode: o.dataMode,
    })),
  );
  return new NextResponse(csv || "order_reference\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cadenro-orders-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
