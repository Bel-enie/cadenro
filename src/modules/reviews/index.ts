import { rateLimit } from "@/lib/auth";
import { one, q, withTx } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { audit } from "@/modules/orders/common";

/**
 * Reviews of collected orders. Only the student who placed an order can review it, only after the kitchen has
 * handed it over (fulfilment COLLECTED), and only once. Public lists show the reviewer's first name, never more.
 */

export interface ReviewDto {
  id: string;
  rating: number;
  comment: string | null;
  firstName: string;
  dishes: string[];
  createdAt: string;
}

export interface RatingSummary {
  average: number;
  count: number;
}

export const REVIEW_COMMENT_MAX = 500;

export function normaliseReviewInput(input: { rating: unknown; comment?: unknown }): { rating: number; comment: string | null } {
  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new DomainError("VALIDATION_ERROR", "Choose a rating from 1 to 5 stars.");
  const raw = typeof input.comment === "string" ? input.comment.trim() : "";
  if (raw.length > REVIEW_COMMENT_MAX) throw new DomainError("VALIDATION_ERROR", `Keep the comment under ${REVIEW_COMMENT_MAX} characters.`);
  return { rating, comment: raw ? raw : null };
}

const firstName = (displayName: string | null) => (displayName ?? "").trim().split(/\s+/)[0] || "Student";

export async function submitReview(studentId: string, orderId: string, input: { rating: unknown; comment?: unknown }): Promise<ReviewDto> {
  const { rating, comment } = normaliseReviewInput(input);
  await rateLimit(`review:${studentId}`, 10, 600);
  const created = await withTx(async (tx) => {
    const row = await one<{ id: string; vendor_id: string }>(
      `insert into order_reviews (order_id, vendor_id, student_id, rating, comment)
       select o.id, o.vendor_id, o.student_id, $3, $4 from orders o
        where o.id = $1 and o.student_id = $2 and o.fulfillment_state = 'COLLECTED'
       on conflict (order_id) do nothing
       returning id, vendor_id`,
      [orderId, studentId, rating, comment],
      tx,
    );
    if (row) {
      await audit(tx, { actor: { type: "STUDENT", id: studentId }, vendorId: row.vendor_id, action: "order.review", objectType: "order", objectId: orderId, metadata: { rating } });
    }
    return row;
  });
  if (!created) {
    const order = await one<{ student_id: string; fulfillment_state: string }>("select student_id, fulfillment_state from orders where id = $1", [orderId]);
    if (!order || order.student_id !== studentId) throw new DomainError("NOT_FOUND", "Order not found.");
    if (order.fulfillment_state !== "COLLECTED") throw new DomainError("INVALID_TRANSITION", "You can review an order once you have collected it.");
    throw new DomainError("INVALID_TRANSITION", "You have already reviewed this order.");
  }
  return (await reviewForOrder(studentId, orderId))!;
}

type ReviewRow = { id: string; rating: number; comment: string | null; display_name: string | null; dishes: string[] | null; created_at: Date };

const toDto = (r: ReviewRow): ReviewDto => ({
  id: r.id,
  rating: r.rating,
  comment: r.comment,
  firstName: firstName(r.display_name),
  dishes: r.dishes ?? [],
  createdAt: r.created_at.toISOString(),
});

const SELECT = `select r.id, r.rating, r.comment, u.display_name, r.created_at,
                       (select array_agg(i.name_snapshot order by i.name_snapshot) from order_items i where i.order_id = r.order_id) as dishes
                  from order_reviews r join users u on u.id = r.student_id`;

/** The student's own review of an order, if they wrote one. */
export async function reviewForOrder(studentId: string, orderId: string): Promise<ReviewDto | null> {
  const row = await one<ReviewRow>(`${SELECT} where r.order_id = $1 and r.student_id = $2`, [orderId, studentId]);
  return row ? toDto(row) : null;
}

/** Average, count and the latest reviews for one kitchen. */
export async function vendorReviews(vendorId: string, limit = 6): Promise<{ summary: RatingSummary | null; reviews: ReviewDto[] }> {
  const [summary, rows] = await Promise.all([
    one<{ average: string | null; count: string }>("select avg(rating)::text as average, count(*)::text as count from order_reviews where vendor_id = $1", [vendorId]),
    q<ReviewRow>(`${SELECT} where r.vendor_id = $1 order by r.created_at desc limit $2`, [vendorId, limit]),
  ]);
  const count = Number(summary?.count ?? 0);
  return {
    summary: count > 0 ? { average: Math.round(Number(summary!.average) * 10) / 10, count } : null,
    reviews: rows.map(toDto),
  };
}
