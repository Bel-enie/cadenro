import { ok, requireApiUser, route } from "@/lib/api";
import { DomainError } from "@/lib/errors";
import { getEventForVendor } from "@/modules/events";
import { maybeRunJobs } from "@/modules/jobs";

export const dynamic = "force-dynamic";

/** GET — one enquiry for the kitchen (owners and managers), polled by the conversation view. */
export const GET = route<{ vendorId: string; requestId: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const { vendorId, requestId } = await params;
  await maybeRunJobs();
  const detail = await getEventForVendor(user.id, vendorId, requestId);
  if (!detail) throw new DomainError("NOT_FOUND", "Enquiry not found.");
  return ok(detail);
});
