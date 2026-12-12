import { assertSameOrigin, ok, readJson, requireApiUser, route } from "@/lib/api";
import { declineEventRequest, getEventForVendor } from "@/modules/events";

export const dynamic = "force-dynamic";

/** POST { reason? } — decline an enquiry that has no payment in progress. */
export const POST = route<{ vendorId: string; requestId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { vendorId, requestId } = await params;
  await declineEventRequest(user.id, vendorId, requestId, await readJson(req));
  return ok(await getEventForVendor(user.id, vendorId, requestId));
});
