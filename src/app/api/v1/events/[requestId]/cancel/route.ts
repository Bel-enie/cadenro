import { assertSameOrigin, ok, requireApiUser, route } from "@/lib/api";
import { cancelEventRequest, getEventForCustomer } from "@/modules/events";

export const dynamic = "force-dynamic";

/** POST — cancel an enquiry before payment (an accepted, unpaid hold is released first). */
export const POST = route<{ requestId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { requestId } = await params;
  await cancelEventRequest(user.id, requestId);
  return ok(await getEventForCustomer(user.id, requestId));
});
