import { Badge } from "@/components/ui";
import { modeCopy } from "@/lib/mode-copy";

/**
 * Always-visible operating-mode badges: what the kitchens are (sample or real) and what checkout does
 * (simulated, Novac test environment, or live). Short labels; the detail is in the tooltip, checkout and Help.
 */
export function ModeBadges({
  className = "",
  merged = false,
}: {
  className?: string;
  /** One chip instead of two, for tight headers ("Sample · Test payments"); the full wording stays in the tooltip. */
  merged?: boolean;
}) {
  const m = modeCopy();
  if (merged) {
    return (
      <div className={`flex items-center ${className}`} aria-label="Operating mode">
        <Badge
          tone={m.sample ? "warning" : m.payments.tone}
          title={`${m.inventory.detail} ${m.payments.detail}`}
        >
          {m.sample ? "Sample" : m.inventory.label} · {m.payments.label}
        </Badge>
      </div>
    );
  }
  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 ${className}`}
      aria-label="Operating mode"
    >
      <Badge tone={m.sample ? "warning" : "success"} title={m.inventory.detail}>
        {m.inventory.label}
      </Badge>
      <Badge tone={m.payments.tone} title={m.payments.detail}>
        {m.payments.label}
      </Badge>
    </div>
  );
}
