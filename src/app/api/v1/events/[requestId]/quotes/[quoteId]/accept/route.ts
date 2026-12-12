import { assertSameOrigin, ok, requireApiUser, requireIdempotencyKey, route } from "@/lib/api";
import { rateLimit } from "@/lib/auth";
import { acceptQuote } from "@/modules/events";

export const dynamic = "force-dynamic";

/**
 * POST with Idempotency-Key — accept the live quotation: the planner checks the kitchen can cook it, then an event
 * order is held for 30 minutes. The response names the order; payment goes through the ordinary checkout page.
 */
export const POST = route<{ requestId: string; quoteId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const key = requireIdempotencyKey(req);
  const { requestId, quoteId } = await params;
  await rateLimit(`event-accept:${user.id}`, 10, 60);
  const result = await acceptQuote(user.id, requestId, quoteId, key);
  return ok(result, { status: result.replayed ? 200 : 201 });
});
