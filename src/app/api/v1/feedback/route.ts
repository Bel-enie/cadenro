import { assertSameOrigin, clientIp, ok, readJson, route } from "@/lib/api";
import { currentUser } from "@/lib/session";
import { submitFeedback } from "@/modules/feedback";

export const dynamic = "force-dynamic";

/**
 * POST: one response to the public feedback form. No account is needed; when the sender is signed in, the response
 * is linked to the account so staff can see it came from someone who used the app. Rate-limited per network address.
 */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const body = await readJson(req, 16 * 1024);
  const user = await currentUser();
  const { id } = await submitFeedback(body, { ip: clientIp(req), userAgent: req.headers.get("user-agent"), userId: user?.id ?? null });
  return ok({ received: true, id }, { status: 201 });
});
