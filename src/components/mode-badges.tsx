import { Badge } from "@/components/ui";
import { modeCopy } from "@/lib/mode-copy";

/** Operating-mode badges for the admin console: what the data is and what checkout does. */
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

/** The payment mode in one quiet line, for the very bottom of a page. Renders nothing when payments are live. */
export function ModeFootnote({ className = "" }: { className?: string }) {
  const { footnote } = modeCopy();
  return footnote ? <p className={className}>{footnote}</p> : null;
}
