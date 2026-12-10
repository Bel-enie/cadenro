import { cn } from "@/components/ui";
import { STANDING_COPY, type SlotStanding } from "@/lib/smart-slots";

const CHIP_TONE: Partial<Record<SlotStanding, string>> = {
  recommended: "bg-primary text-white",
  filling: "bg-accent-soft text-[#7a5300]",
  full: "bg-surface-2 text-muted",
  closed: "bg-surface-2 text-muted",
};

/** Smart Slots chip: shown for the standings worth a glance; plain "available" windows need no badge. */
export function StandingChip({ standing }: { standing: SlotStanding }) {
  const tone = CHIP_TONE[standing];
  if (!tone) return null;
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold",
        tone,
      )}
    >
      {STANDING_COPY[standing].label}
    </span>
  );
}
