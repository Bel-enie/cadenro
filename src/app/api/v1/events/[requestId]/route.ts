import { ok, requireApiUser, route } from "@/lib/api";
import { DomainError } from "@/lib/errors";
import { getEventForCustomer } from "@/modules/events";
import { maybeRunJobs } from "@/modules/jobs";

export const dynamic = "force-dynamic";

/** GET — one enquiry with its conversation and quotations (polled by the conversation view). */
export const GET = route<{ requestId: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const { requestId } = await params;
  await maybeRunJobs();
  const detail = await getEventForCustomer(user.id, requestId);
  if (!detail) throw new DomainError("NOT_FOUND", "Enquiry not found.");
  return ok(detail);
});
