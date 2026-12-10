import { assertSameOrigin, ok, requireApiUser, requireIdempotencyKey, route } from "@/lib/api";
import { rateLimit } from "@/lib/auth";
import { startCheckout } from "@/modules/payments/checkout";

export const dynamic = "force-dynamic";

/** POST /api/v1/orders/:id/checkout — creates (or resumes) the provider checkout for a live hold. */
export const POST = route<{ orderId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const key = requireIdempotencyKey(req);
  const { orderId } = await params;
  await rateLimit(`checkout:${user.id}`, 20, 60);
  return ok(await startCheckout(user.id, orderId, key));
});
