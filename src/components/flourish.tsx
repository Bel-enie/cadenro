import { cn } from "@/components/ui";

/** Hand-drawn underline that draws itself once (static under reduced motion). Decorative only. */
export function Squiggle({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox="0 0 300 14"
      preserveAspectRatio="none"
      className={cn("squiggle-draw pointer-events-none h-3", className)}
    >
      <path
        d="M3 9 C40 3 70 3 100 8 S160 13 200 7 S262 2 297 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
