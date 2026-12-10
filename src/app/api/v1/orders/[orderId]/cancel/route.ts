import { z } from "zod";
import { assertSameOrigin, ok, readJson, requireApiUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { getOrderForStudent, requestCancellation } from "@/modules/orders";

export const dynamic = "force-dynamic";

/** POST — release an unpaid hold immediately, or file a cancellation request for a paid order. */
export const POST = route<{ orderId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { orderId } = await params;
  await rateLimit(`cancel:${user.id}`, 20, 60);
  const body = z.object({ reason: z.string().trim().max(500).default("") }).safeParse(await readJson(req));
  if (!body.success) throw new DomainError("VALIDATION_ERROR", "Reason too long.");
  const result = await requestCancellation(user.id, orderId, body.data.reason);
  return ok({ ...result, order: await getOrderForStudent(user.id, orderId) });
});
