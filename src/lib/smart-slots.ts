/**
 * Smart Slots: a plain-language standing for each pickup window, from the same counters the server reserves
 * against (total, held and allocated units). Labels only; the reservation itself is still the atomic server-side
 * hold, so a label can never promise a place the server would refuse.
 *
 * - "full"        no units left.
 * - "closed"      units left but ordering for it has closed (lead time passed, or the window is paused).
 * - "short"       open, but fewer places left than the portions in this order.
 * - "filling"     open with room, but a quarter or less of the window is left (at least the last two places).
 * - "recommended" the earliest open window with room to spare for this order; exactly one at most.
 * - "available"   any other open window with room.
 */
export type SlotStanding =
  "recommended" | "available" | "filling" | "short" | "full" | "closed";

export interface SlotCounters {
  id: string;
  startAt: string;
  totalUnits: number;
  availableUnits: number;
  bookable: boolean;
}

export function isFillingUp(
  s: Pick<SlotCounters, "totalUnits" | "availableUnits">,
): boolean {
  if (s.availableUnits <= 0) return false;
  return s.availableUnits <= Math.max(2, Math.ceil(s.totalUnits * 0.25));
}

function baseStanding(
  s: SlotCounters,
  portions: number,
): Exclude<SlotStanding, "recommended"> {
  if (s.availableUnits <= 0) return "full";
  if (!s.bookable) return "closed";
  if (s.availableUnits < Math.max(1, portions)) return "short";
  return isFillingUp(s) ? "filling" : "available";
}

/** The earliest window that is open, fits the order and is not filling up. Null when none qualifies. */
export function recommendedSlot(
  slots: SlotCounters[],
  portions: number,
): string | null {
  const ordered = [...slots].sort(
    (a, b) =>
      Date.parse(a.startAt) - Date.parse(b.startAt) || (a.id < b.id ? -1 : 1),
  );
  return (
    ordered.find((s) => baseStanding(s, portions) === "available")?.id ?? null
  );
}

export function slotStanding(
  s: SlotCounters,
  portions: number,
  recommendedId: string | null,
): SlotStanding {
  const base = baseStanding(s, portions);
  return base === "available" && s.id === recommendedId ? "recommended" : base;
}

export const STANDING_COPY: Record<
  SlotStanding,
  { label: string; selectable: boolean }
> = {
  recommended: { label: "Recommended", selectable: true },
  available: { label: "Available", selectable: true },
  filling: { label: "Filling up", selectable: true },
  short: { label: "Not enough left", selectable: false },
  full: { label: "Fully booked", selectable: false },
  closed: { label: "Closed", selectable: false },
};

/** Second line under a window: how many places, in words a student reads at a glance. */
export function standingDetail(
  standing: SlotStanding,
  availableUnits: number,
): string {
  switch (standing) {
    case "full":
      return "No places left";
    case "closed":
      return "Ordering has closed";
    case "short":
      return `Only ${availableUnits} left`;
    case "filling":
      return `${availableUnits} left`;
    case "recommended":
    case "available":
      return `${availableUnits} places left`;
  }
}
