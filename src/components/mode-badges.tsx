import { Badge } from "@/components/ui";
import { modeCopy } from "@/lib/mode-copy";

/**
 * Always-visible operating-mode badges: what the kitchens are (sample or real) and what checkout does
 * (simulated, Novac test environment, or live). Short labels; the detail is in the tooltip, checkout and Help.
 */
export function ModeBadges({ className = "" }: { className?: string }) {
  const m = modeCopy();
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
