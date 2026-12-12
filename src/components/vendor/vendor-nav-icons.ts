import type { LucideIcon } from "lucide-react";
import {
  Banknote,
  CalendarDays,
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  PartyPopper,
  QrCode,
  Settings,
  UtensilsCrossed,
  Workflow,
} from "lucide-react";

/**
 * Kitchen workspace section icons. A plain module (not a client file) so the server-rendered shell and the client
 * rail read the same map; a value exported from a "use client" file is only a reference on the server.
 */
export type VendorNavKey =
  | "overview"
  | "kitchen"
  | "collect"
  | "orders"
  | "planner"
  | "pickup-times"
  | "menu"
  | "events"
  | "money"
  | "settings";

export const VENDOR_ICONS: Record<VendorNavKey, LucideIcon> = {
  overview: LayoutDashboard,
  kitchen: ChefHat,
  collect: QrCode,
  orders: ClipboardList,
  planner: Workflow,
  "pickup-times": CalendarDays,
  menu: UtensilsCrossed,
  events: PartyPopper,
  money: Banknote,
  settings: Settings,
};
