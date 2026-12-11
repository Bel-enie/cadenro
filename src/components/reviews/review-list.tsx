import { formatDateWAT } from "@/lib/time";
import type { RatingSummary, ReviewDto } from "@/modules/reviews";
import { Card } from "@/components/ui";
import { RatingLine, Stars } from "./stars";

/** A kitchen's rating and latest reviews. Every review comes from a collected order. */
export function ReviewList({
  summary,
  reviews,
  className = "",
}: {
  summary: RatingSummary | null;
  reviews: ReviewDto[];
  className?: string;
}) {
  return (
    <section aria-labelledby="reviews-h" className={className}>
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="reviews-h" className="text-xl font-semibold">
          Reviews
        </h2>
        {summary && <RatingLine average={summary.average} count={summary.count} />}
      </div>
      <p className="mt-1 text-sm text-muted">Only students who collected an order can review it.</p>
      {reviews.length === 0 ? (
        <p className="mt-4 rounded-card border border-dashed border-border p-5 text-sm text-muted">
          No reviews yet. Students can rate their order after they collect it.
        </p>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {reviews.map((r) => (
            <li key={r.id}>
              <Card className="h-full p-4">
                <div className="flex items-center justify-between gap-2">
                  <Stars value={r.rating} />
                  <span className="text-xs text-muted">{formatDateWAT(r.createdAt)}</span>
                </div>
                {r.comment && <p className="mt-2 text-sm text-ink">&ldquo;{r.comment}&rdquo;</p>}
                <p className="mt-2 text-xs text-muted">
                  {r.firstName}
                  {r.dishes.length > 0 && <> · ordered {r.dishes.join(", ")}</>}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
