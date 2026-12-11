import { Star } from "lucide-react";

/** Read-only star rating. Partial stars are drawn by clipping a filled star over an empty one. */
export function Stars({
  value,
  size = "sm",
  className = "",
}: {
  value: number;
  size?: "sm" | "md";
  className?: string;
}) {
  const px = size === "md" ? "size-5" : "size-4";
  return (
    <span
      className={`inline-flex items-center gap-0.5 ${className}`}
      role="img"
      aria-label={`${value.toLocaleString("en-NG", { maximumFractionDigits: 1 })} out of 5 stars`}
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className={`relative inline-block ${px}`} aria-hidden>
            <Star className={`absolute inset-0 ${px} text-accent-dark/35`} />
            {fill > 0 && (
              <span
                className="absolute inset-y-0 left-0 overflow-hidden"
                style={{ width: `${fill * 100}%` }}
              >
                <Star className={`${px} fill-accent text-accent-dark`} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

/** "4.6 (12 reviews)" with stars, or nothing when there are no reviews. */
export function RatingLine({
  average,
  count,
  className = "",
}: {
  average: number;
  count: number;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm ${className}`}>
      <Stars value={average} />
      <span className="font-semibold text-ink">
        {average.toLocaleString("en-NG", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
      </span>
      <span className="text-muted">
        ({count} review{count === 1 ? "" : "s"})
      </span>
    </span>
  );
}
