import { cn } from "@/components/ui";

/** Deterministic jagged line so server and client draw the same tear. */
function tear(seed: number, base: number, spread: number): string {
  let s = seed >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  let d = "M0 32 L0 " + (base + rand() * spread).toFixed(1);
  for (let x = 9; x < 1200; x += 9 + Math.round(rand() * 10)) {
    d += ` L${x} ${(base + rand() * spread).toFixed(1)}`;
  }
  return d + ` L1200 ${(base + rand() * spread).toFixed(1)} L1200 32 Z`;
}

/**
 * A torn-paper edge where two bands of colour meet. Put it in a zero-height `relative` wrapper at the
 * seam: "up" tears into the band above with the colour of the band below (set via `text-*`), "down"
 * tears into the band below. Decorative only.
 */
export function PaperEdge({
  direction,
  className,
  seed = 11,
}: {
  direction: "up" | "down";
  className?: string;
  seed?: number;
}) {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox="0 0 1200 32"
      preserveAspectRatio="none"
      className={cn(
        "pointer-events-none absolute inset-x-0 z-10 block h-4 w-full sm:h-6",
        direction === "up"
          ? "bottom-[calc(100%-1px)]"
          : "top-[calc(100%-1px)] -scale-y-100",
        className,
      )}
    >
      <path d={tear(seed + 5, 3, 12)} fill="#fffdf8" opacity="0.85" />
      <path d={tear(seed, 8, 12)} fill="currentColor" />
    </svg>
  );
}

/** Zero-height seam that holds a PaperEdge between two sections. */
export function PaperSeam({
  direction,
  className,
  seed,
}: {
  direction: "up" | "down";
  className: string;
  seed?: number;
}) {
  return (
    <div aria-hidden className="relative h-0">
      <PaperEdge direction={direction} className={className} seed={seed} />
    </div>
  );
}
