import type { OrderDto } from "./index";

/**
 * The vendor "Orders overview" board, computed from one service day's orders. Pure, so the counts on the tabs,
 * the list under each tab, the search and the measured prep time always agree with each other.
 *
 * Paid commitments and unpaid holds are kept apart: "All paid" only counts orders whose payment Cadenro has
 * verified; holds are estimates and have their own tab.
 */
export type BoardTab =
  | "all"
  | "to_start"
  | "preparing"
  | "ready"
  | "collected"
  | "holds"
  | "problems";

export const BOARD_TABS: ReadonlyArray<{ key: BoardTab; label: string }> = [
  { key: "all", label: "All paid" },
  { key: "to_start", label: "To start" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "collected", label: "Collected" },
  { key: "holds", label: "Unpaid holds" },
  { key: "problems", label: "Needs attention" },
];

/** Older links used the queue filter names; they still land somewhere sensible. */
const ALIASES: Record<string, BoardTab> = { paid_open: "all" };

export function parseBoardTab(value: string | undefined): BoardTab {
  if (!value) return "all";
  if (value in ALIASES) return ALIASES[value]!;
  return BOARD_TABS.some((t) => t.key === value) ? (value as BoardTab) : "all";
}

type BoardOrder = Pick<
  OrderDto,
  | "paymentState"
  | "allocationState"
  | "fulfillmentState"
  | "refundState"
  | "holdLive"
>;

const isPaid = (o: BoardOrder) => o.paymentState === "VERIFIED";
const isPaidAllocated = (o: BoardOrder) =>
  isPaid(o) && o.allocationState === "ALLOCATED";

export function matchesTab(o: BoardOrder, tab: BoardTab): boolean {
  switch (tab) {
    case "all":
      return isPaid(o);
    case "to_start":
      return isPaidAllocated(o) && o.fulfillmentState === "NOT_STARTED";
    case "preparing":
      return isPaidAllocated(o) && o.fulfillmentState === "PREPARING";
    case "ready":
      return isPaidAllocated(o) && o.fulfillmentState === "READY";
    case "collected":
      return o.fulfillmentState === "COLLECTED";
    case "holds":
      return !isPaid(o) && o.holdLive;
    case "problems":
      return (
        o.allocationState === "EXCEPTION" ||
        o.fulfillmentState === "EXCEPTION" ||
        o.fulfillmentState === "NO_SHOW" ||
        o.refundState !== "NONE"
      );
  }
}

export function tabCounts(orders: BoardOrder[]): Record<BoardTab, number> {
  const counts = Object.fromEntries(
    BOARD_TABS.map((t) => [t.key, 0]),
  ) as Record<BoardTab, number>;
  for (const o of orders)
    for (const t of BOARD_TABS) if (matchesTab(o, t.key)) counts[t.key] += 1;
  return counts;
}

/** Case-insensitive match on the order reference, the customer's first name and the item names. */
export function searchOrders<
  T extends Pick<OrderDto, "publicReference" | "customerLabel" | "items">,
>(orders: T[], query: string | undefined): T[] {
  const q = (query ?? "").trim().toLowerCase();
  if (!q) return orders;
  return orders.filter(
    (o) =>
      o.publicReference.toLowerCase().includes(q) ||
      o.customerLabel.toLowerCase().includes(q) ||
      o.items.some((i) => i.name.toLowerCase().includes(q)),
  );
}

/**
 * Mean minutes from "preparing" to "ready", over orders where both moments were recorded. Null when nothing has
 * been through the kitchen yet: a measured average, never an estimate.
 */
export function averagePrepMinutes(
  orders: Array<Pick<OrderDto, "preparingAt" | "readyAt">>,
): { minutes: number; measured: number } | null {
  let total = 0;
  let measured = 0;
  for (const o of orders) {
    if (!o.preparingAt || !o.readyAt) continue;
    const ms = Date.parse(o.readyAt) - Date.parse(o.preparingAt);
    if (!Number.isFinite(ms) || ms < 0) continue;
    total += ms;
    measured += 1;
  }
  if (measured === 0) return null;
  return { minutes: Math.round(total / measured / 6000) / 10, measured };
}

export function paginate<T>(
  list: T[],
  page: number,
  size: number,
): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const p = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { items: list.slice((p - 1) * size, p * size), page: p, pages };
}

/** Compact "time since" for a card ("just now", "4 min ago", "2 h ago"). */
export function sinceLabel(iso: string, now: number): string {
  const mins = Math.floor((now - Date.parse(iso)) / 60000);
  if (!Number.isFinite(mins) || mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}
