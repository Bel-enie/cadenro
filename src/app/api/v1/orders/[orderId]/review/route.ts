import { assertSameOrigin, ok, readJson, requireApiUser, route } from "@/lib/api";
import { reviewForOrder, submitReview } from "@/modules/reviews";

export const dynamic = "force-dynamic";

/** GET: the signed-in student's review of this order, or null. */
export const GET = route<{ orderId: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const { orderId } = await params;
  return ok({ review: await reviewForOrder(user.id, orderId) });
});

/** POST: review a collected order (1 to 5 stars, optional comment). Only the student who placed it, only once. */
export const POST = route<{ orderId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { orderId } = await params;
  const body = (await readJson(req)) as { rating?: unknown; comment?: unknown } | null;
  const review = await submitReview(user.id, orderId, { rating: body?.rating, comment: body?.comment });
  return ok({ review }, { status: 201 });
});
