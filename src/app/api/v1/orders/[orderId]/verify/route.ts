import { assertSameOrigin, ok, requireApiUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { getOrderForStudent } from "@/modules/orders";
import { verifyOrderPayments } from "@/modules/payments/verify";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/orders/:id/verify — asks the server to re-check this order's payment attempts with the provider.
 * The client cannot assert success; it can only request a check. Returns the refreshed order.
 */
export const POST = route<{ orderId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { orderId } = await params;
  await rateLimit(`verify:${user.id}`, 60, 60);
  const existing = await getOrderForStudent(user.id, orderId);
  if (!existing) throw new DomainError("NOT_FOUND", "Order not found.");
  const outcomes = await verifyOrderPayments(orderId, { type: "STUDENT", id: user.id }, "client_poll");
  const order = await getOrderForStudent(user.id, orderId);
  return ok({ order, checks: outcomes.map((o) => ({ merchantReference: o.attempt.merchant_reference, attemptStatus: o.attemptStatus, providerStatus: o.providerStatus ?? null, commit: o.commit ?? null })) });
});
