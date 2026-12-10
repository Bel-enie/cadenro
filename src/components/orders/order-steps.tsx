import { Check } from "lucide-react";
import { cn } from "@/components/ui";

const STEPS = ["Choose food", "Pickup time", "Pay", "Collect"] as const;

/**
 * Where the student is in an order: a plain four-step progression. Completed steps get a check, the current
 * one is filled; the meaning is carried by text and aria-current, never by colour or motion alone.
 */
/** `current` 4 means every step is done (collected). */
export function OrderSteps({
  current,
  className,
}: {
  current: 0 | 1 | 2 | 3 | 4;
  className?: string;
}) {
  return (
    <ol
      className={cn(
        "flex items-center gap-1.5 text-xs sm:gap-2 sm:text-sm",
        className,
      )}
      aria-label="Order progress"
    >
      {STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li
            key={label}
            className="flex min-w-0 items-center gap-1.5 sm:gap-2"
            aria-current={active ? "step" : undefined}
          >
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border text-[11px] font-semibold transition-colors duration-[240ms]",
                done && "border-success bg-success text-white",
                active && "border-primary bg-primary text-white",
                !done && !active && "border-border bg-surface text-muted",
              )}
            >
              {done ? (
                <Check aria-hidden className="size-3.5" strokeWidth={3} />
              ) : (
                i + 1
              )}
              <span className="sr-only">
                {done ? " (done)" : active ? " (current step)" : ""}
              </span>
            </span>
            <span
              className={cn(
                "truncate",
                active
                  ? "font-semibold text-ink"
                  : done
                    ? "text-ink"
                    : "text-muted",
                !active && "max-sm:hidden",
              )}
            >
              {label}
            </span>
            {i < STEPS.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "h-px w-4 shrink-0 sm:w-8",
                  done ? "bg-success" : "bg-border",
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
