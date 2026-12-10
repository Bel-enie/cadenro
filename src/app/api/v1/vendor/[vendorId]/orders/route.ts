import { ok, requireApiUser, route } from "@/lib/api";
import { ALL_STAFF, requireVendorRole } from "@/lib/auth";
import { localDateWAT } from "@/lib/time";
import { maybeRunJobs } from "@/modules/jobs";
import { listVendorOrders, type VendorQueueFilter } from "@/modules/orders";

export const dynamic = "force-dynamic";

const FILTERS: VendorQueueFilter[] = ["paid_open", "preparing", "ready", "collected", "problems", "holds", "all"];

/** GET ?date=YYYY-MM-DD&filter=paid_open — the kitchen/orders queue for one service date. */
export const GET = route<{ vendorId: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const { vendorId } = await params;
  await requireVendorRole(user.id, vendorId, ALL_STAFF);
  await maybeRunJobs();
  const url = new URL(req.url);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get("date") ?? "") ? url.searchParams.get("date")! : localDateWAT();
  const f = url.searchParams.get("filter") as VendorQueueFilter | null;
  const filter = f && FILTERS.includes(f) ? f : "paid_open";
  return ok({ date, filter, orders: await listVendorOrders(vendorId, date, filter) });
});
