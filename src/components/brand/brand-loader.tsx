import { LOGO_RINGS } from "./logo";

/** Drawing order of the mark: top, left, bottom, the way a "C" is written; then the handover dot lands. */
const ORDER = [2, 1, 0] as const;

/**
 * Branded loading state for a real client-side wait (for example, pickup times being fetched). The three stages
 * of the mark light up in turn and the dot lands: one 900 ms cycle, repeating only while the wait lasts. Nothing
 * holds it on screen longer than that. It stays invisible for the first 120 ms so quick loads never flash it.
 * Under reduced motion it is a still mark with the same text.
 *
 * Not used as a route `loading.tsx`: a route-level Suspense boundary makes Next.js stream a 200 before the page
 * can redirect or 404, which turned role redirects into client-side ones (caught by the hosted smoke test).
 */
export function BrandLoader({
  label = "Loading",
  compact = false,
}: {
  label?: string;
  compact?: boolean;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        compact
          ? "brand-loader flex items-center gap-3 py-3"
          : "brand-loader grid min-h-[50vh] place-items-center"
      }
    >
      <div
        className={compact ? "contents" : "flex flex-col items-center gap-4"}
      >
        <svg
          viewBox="0 0 48 48"
          className={compact ? "size-8" : "size-14"}
          aria-hidden
          focusable="false"
        >
          {ORDER.map((i, n) => (
            <path
              key={i}
              d={LOGO_RINGS[i]}
              fill="var(--color-primary)"
              className="brand-loader-seg"
              style={{ animationDelay: `${n * 120}ms` }}
            />
          ))}
          <circle
            cx="39.5"
            cy="24"
            r="5"
            fill="var(--color-accent)"
            className="brand-loader-dot"
          />
        </svg>
        <p className="text-sm font-medium text-muted">{label}…</p>
      </div>
    </div>
  );
}
