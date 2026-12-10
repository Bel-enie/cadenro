import type { LucideIcon } from "lucide-react";
import { cn } from "@/components/ui";

/** Colour pairs for stat cards: the figure's colour and its icon chip. All pass 4.5:1 on the card. */
export const KPI_TONES = {
  ink: { text: "text-ink", chip: "bg-surface-2 text-ink" },
  primary: { text: "text-primary", chip: "bg-primary-soft text-primary-dark" },
  amber: { text: "text-[#a86a00]", chip: "bg-accent-soft text-[#7a5300]" },
  blue: { text: "text-[#2f4f86]", chip: "bg-[#e6ecf6] text-[#2f4f86]" },
  green: { text: "text-[#24613a]", chip: "bg-[#e3efe6] text-[#24613a]" },
} as const;

/** Stat card used across the kitchen workspace: label, icon chip, big figure, one-line hint. */
export function Kpi({
  label,
  value,
  unit,
  hint,
  icon: Icon,
  tone,
  className,
}: {
  className?: string;
  label: string;
  value: string;
  unit?: string;
  hint: string;
  icon: LucideIcon;
  tone: { text: string; chip: string };
}) {
  return (
    <div
      className={cn(
        "flex flex-col rounded-[20px] border border-border bg-surface p-5 shadow-card lg:col-span-1",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        <span
          aria-hidden
          className={cn(
            "grid size-9 place-items-center rounded-full",
            tone.chip,
          )}
        >
          <Icon className="size-[18px]" />
        </span>
      </div>
      <p
        className={cn(
          "tabular mt-5 text-[34px] font-bold leading-none tracking-[-0.03em]",
          tone.text,
        )}
      >
        {value}
        {unit && (
          <span className="ml-1.5 text-base font-semibold tracking-normal text-muted">
            {unit}
          </span>
        )}
      </p>
      <p className="mt-2.5 text-xs text-muted">{hint}</p>
    </div>
  );
}
