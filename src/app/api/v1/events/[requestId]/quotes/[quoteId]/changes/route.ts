import { assertSameOrigin, ok, readJson, requireApiUser, route } from "@/lib/api";
import { getEventForCustomer, requestQuoteChanges } from "@/modules/events";

export const dynamic = "force-dynamic";

/** POST { body } — ask the kitchen to revise the live quotation. */
export const POST = route<{ requestId: string; quoteId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { requestId, quoteId } = await params;
  await requestQuoteChanges(user.id, requestId, quoteId, await readJson(req));
  return ok(await getEventForCustomer(user.id, requestId));
});
