import { assertSameOrigin, ok, readJson, requireApiUser, route } from "@/lib/api";
import { getEventForVendor, sendQuote } from "@/modules/events";

export const dynamic = "force-dynamic";

/** POST — send a quotation (a revision supersedes the live one). Refused if the planner says it cannot be cooked in time. */
export const POST = route<{ vendorId: string; requestId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { vendorId, requestId } = await params;
  const sent = await sendQuote(user.id, vendorId, requestId, await readJson(req));
  return ok({ ...sent, event: await getEventForVendor(user.id, vendorId, requestId) }, { status: 201 });
});
