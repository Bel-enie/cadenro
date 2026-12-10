import { LOGO_RINGS } from "./logo";

/** Drawing order of the mark: top, left, bottom, the way a "C" is written; then the handover dot lands. */
const ORDER = [2, 1, 0] as const;

/**
 * Branded loading state for route transitions (used by loading.tsx). The three stages of the mark light up in
 * turn and the dot lands: one 900 ms cycle, repeating only while the page is actually loading. Nothing holds it
 * on screen longer than the load. It stays invisible for the first 120 ms so quick navigations never flash it.
 * Under reduced motion it is a still mark with the same text.
 */
export function BrandLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="brand-loader grid min-h-[50vh] place-items-center"
    >
      <div className="flex flex-col items-center gap-4">
        <svg
          viewBox="0 0 48 48"
          className="size-14"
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
