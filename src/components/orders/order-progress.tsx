import { Check } from "lucide-react";
import { cn, Notice, TimeWAT } from "@/components/ui";
import {
  orderMilestones,
  type MilestoneInput,
} from "@/modules/orders/milestones";

/**
 * Plain-language progress for an order. Each step keeps its DOM identity across live refreshes, so when the
 * backend confirms the next state the dot and connector ease into their new colours (240ms) rather than jump.
 * The meaning is carried by text ("done", "now"), not by colour or motion alone.
 */
export function OrderProgress({
  order,
  className,
}: {
  order: MilestoneInput;
  className?: string;
}) {
  const { milestones, interruption } = orderMilestones(order);
  return (
    <div className={className}>
      {interruption && (
        <Notice
          tone={interruption.tone}
          title={interruption.title}
          className="mb-4"
        >
          {interruption.body}
        </Notice>
      )}
      <ol className="relative">
        {milestones.map((m, i) => {
          const last = i === milestones.length - 1;
          return (
            <li key={m.key} className="relative flex gap-3 pb-5 last:pb-0">
              {!last && (
                <span
                  aria-hidden
                  className="absolute left-[11px] top-7 h-[calc(100%-1.75rem)] w-0.5 overflow-hidden rounded-full bg-border"
                >
                  <span
                    className={cn(
                      "block h-full w-full origin-top bg-success transition-transform duration-[320ms] ease-out-soft",
                      m.state === "done" &&
                        milestones[i + 1]!.state !== "upcoming"
                        ? "scale-y-100"
                        : m.state === "done"
                          ? "scale-y-100"
                          : "scale-y-0",
                    )}
                  />
                </span>
              )}
              <span
                aria-hidden
                className={cn(
                  "relative z-[1] mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 transition-[background-color,border-color,box-shadow] duration-[240ms]",
                  m.state === "done" && "border-success bg-success text-white",
                  m.state === "current" &&
                    "border-primary bg-surface shadow-[0_0_0_4px_var(--color-primary-soft)]",
                  m.state === "upcoming" && "border-border bg-surface",
                )}
              >
                {m.state === "done" ? (
                  <Check className="size-3.5" strokeWidth={3} />
                ) : m.state === "current" ? (
                  <span className="size-2 rounded-full bg-primary" />
                ) : null}
              </span>
              <div className="min-w-0">
                <p
                  className={cn(
                    "text-sm",
                    m.state === "upcoming"
                      ? "text-muted"
                      : "font-semibold text-ink",
                  )}
                >
                  {m.label}
                  <span className="sr-only">
                    {m.state === "done"
                      ? " (done)"
                      : m.state === "current"
                        ? " (in progress)"
                        : " (not yet)"}
                  </span>
                </p>
                {m.at && (
                  <p className="text-xs text-muted">
                    <TimeWAT iso={m.at} withDate />
                  </p>
                )}
                {m.note && <p className="text-xs text-muted">{m.note}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
