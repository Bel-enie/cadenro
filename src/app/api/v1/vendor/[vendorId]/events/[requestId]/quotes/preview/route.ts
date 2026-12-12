import { assertSameOrigin, ok, readJson, requireApiUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/auth";
import { previewQuote } from "@/modules/events";

export const dynamic = "force-dynamic";

/** POST — price a draft quotation and run the kitchen capacity check. Saves nothing. */
export const POST = route<{ vendorId: string; requestId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { vendorId, requestId } = await params;
  await rateLimit(`event-preview:${user.id}`, 60, 60);
  return ok(await previewQuote(user.id, vendorId, requestId, await readJson(req)));
});
