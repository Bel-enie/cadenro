"use server";

import { redirect } from "next/navigation";
import { isDomainError } from "@/lib/errors";
import { requireContext } from "@/lib/session";
import { rememberVendor } from "@/lib/vendor-context";
import { archiveMenuItem, addStaffByEmail, createMenuItem, createServiceDay, createStation, removeStaff, updateMenuItem, updatePortionBudget, updateSlotCapacity, updateVendorSettings } from "@/modules/catalog";
import { markException, markPreparing, markReady, recordArrival } from "@/modules/fulfilment";
import { markVendorNotificationsRead } from "@/modules/notifications";
import { approvePlan } from "@/modules/planning";

/**
 * Vendor workspace server actions. Every module call re-checks the actor's membership and role server-side;
 * these wrappers only translate form data and route the outcome back to the page as ?ok= / ?error=.
 */

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const safePath = (p: string) => (p.startsWith("/vendor") && !p.includes("//") ? p : "/vendor");

async function actor(vendorId: string): Promise<string> {
  const ctx = await requireContext("/vendor");
  if (!ctx.memberships.some((m) => m.vendorId === vendorId)) redirect("/vendor");
  return ctx.user.id;
}

/** Runs fn; on a domain error redirects back with the message, otherwise redirects with the success note. */
async function run(back: string, fn: () => Promise<string | void>): Promise<never> {
  let message: { ok?: string; error?: string } = {};
  try {
    const ok = await fn();
    message = { ok: ok ?? "Saved." };
  } catch (err) {
    if (!isDomainError(err)) throw err;
    message = { error: err.message };
  }
  const url = new URL(safePath(back), "http://local");
  url.searchParams.delete("ok");
  url.searchParams.delete("error");
  if (message.ok) url.searchParams.set("ok", message.ok);
  if (message.error) url.searchParams.set("error", message.error);
  redirect(`${url.pathname}${url.search}`);
}

export async function switchVendorAction(formData: FormData): Promise<void> {
  const vendorId = s(formData, "vendorId");
  await actor(vendorId);
  await rememberVendor(vendorId);
  redirect("/vendor");
}

export async function orderAction(formData: FormData): Promise<void> {
  const vendorId = s(formData, "vendorId");
  const orderId = s(formData, "orderId");
  const action = s(formData, "action");
  const version = Number(s(formData, "version"));
  const back = s(formData, "back") || `/vendor/orders/${orderId}`;
  const userId = await actor(vendorId);
  await run(back, async () => {
    switch (action) {
      case "prepare":
        await markPreparing(userId, vendorId, orderId, version);
        return "Order marked as preparing.";
      case "ready":
        await markReady(userId, vendorId, orderId, version);
        return "Order marked ready; the student has been notified and their pickup code issued.";
      case "exception":
        await markException(userId, vendorId, orderId, version, s(formData, "reason"));
        return "Order flagged as an exception and a support case opened.";
      case "arrived":
        await recordArrival(userId, vendorId, orderId);
        return "Arrival recorded.";
      default:
        return "Nothing to do.";
    }
  });
}

export async function approvePlanAction(formData: FormData): Promise<void> {
  const vendorId = s(formData, "vendorId");
  const serviceDayId = s(formData, "serviceDayId");
  const userId = await actor(vendorId);
  await run(`/vendor/planner?day=${encodeURIComponent(serviceDayId)}`, async () => {
    await approvePlan(userId, vendorId, serviceDayId, s(formData, "inputHash"), formData.get("acknowledgeRisks") === "on");
    return "Plan approved for these exact inputs. It is marked stale automatically if paid demand changes.";
  });
}

function menuItemInput(fd: FormData) {
  const naira = s(fd, "priceNaira");
  const priceKobo = /^\d+(\.\d{1,2})?$/.test(naira) ? Math.round(Number(naira) * 100).toString() : "0";
  return {
    name: s(fd, "name"),
    description: s(fd, "description"),
    category: s(fd, "category") || "Meals",
    allergenNote: s(fd, "allergenNote"),
    priceKobo,
    prepMinutes: s(fd, "prepMinutes"),
    batchCapacity: s(fd, "batchCapacity"),
    stationId: s(fd, "stationId") || null,
    active: fd.get("active") === "on",
  };
}

export async function createMenuItemAction(formData: FormData): Promise<void> {
  const vendorId = s(formData, "vendorId");
  const userId = await actor(vendorId);
  await run("/vendor/menu", async () => {
    const item = await createMenuItem(userId, vendorId, menuItemInput(formData));
    return `Added "${item.name}".`;
  });
}

export async function updateMenuItemAction(formData: FormData): Promise<void> {
  const vendorId = s(formData, "vendorId");
  const userId = await actor(vendorId);
  await run("/vendor/menu", async () => {
    const item = await updateMenuItem(userId, vendorId, s(formData, "itemId"), Number(s(formData, "version")), menuItemInput(formData));
    return `Updated "${item.name}" (menu version ${item.version}). Carts holding the old version re-quote automatically.`;
  });
}

export async function archiveMenuItemAction(formData: FormData): Promise<void> {
  const vendorId = s(formData, "vendorId");
  const userId = await actor(vendorId);
  await run("/vendor/menu", async () => {
    await archiveMenuItem(userId, vendorId, s(formData, "itemId"));
    return "Item archived. Existing orders keep their snapshot.";
  });
}

export async function createServiceDayAction(formData: FormData): Promise<void> {
  const vendorId = s(formData, "vendorId");
  const userId = await actor(vendorId);
  await run("/vendor/service-days", async () => {
    await createServiceDay(userId, vendorId, {
      localDate: s(formData, "localDate"),
      openLocal: s(formData, "openLocal"),
      closeLocal: s(formData, "closeLocal"),
      slotMinutes: s(formData, "slotMinutes"),
      unitsPerSlot: s(formData, "unitsPerSlot"),
      portionsPerItem: s(formData, "portionsPerItem"),
      kitchenOpenLocal: s(formData, "kitchenOpenLocal") || undefined,
      serviceEvent: s(formData, "serviceEvent") || undefined,
    });
    return "Service day created with pickup windows and portion budgets.";
  });
}

export async function updateSlotAction(formData: FormData): Promise<void> {
  const vendorId = s(formData, "vendorId");
  const userId = await actor(vendorId);
  await run("/vendor/service-days", async () => {
    await updateSlotCapacity(userId, vendorId, s(formData, "slotId"), Number(s(formData, "totalUnits")), formData.get("active") === "on");
    return "Window updated.";
  });
}

export async function updateBudgetAction(formData: FormData): Promise<void> {
  const vendorId = s(formData, "vendorId");
  const userId = await actor(vendorId);
  await run("/vendor/service-days", async () => {
    await updatePortionBudget(userId, vendorId, s(formData, "budgetId"), Number(s(formData, "totalPortions")));
    return "Portion budget updated.";
  });
}

export async function updateSettingsAction(formData: FormData): Promise<void> {
  const vendorId = s(formData, "vendorId");
  const userId = await actor(vendorId);
  await run("/vendor/settings", async () => {
    await updateVendorSettings(userId, vendorId, {
      name: s(formData, "name"),
      description: s(formData, "description"),
      locationText: s(formData, "locationText"),
      pickupInstructions: s(formData, "pickupInstructions"),
      policyText: s(formData, "policyText"),
      packingBufferMinutes: s(formData, "packingBufferMinutes"),
      minLeadMinutes: s(formData, "minLeadMinutes"),
      graceMinutes: s(formData, "graceMinutes"),
      published: formData.get("published") === "on",
      salesPaused: formData.get("salesPaused") === "on",
    });
    return "Settings saved.";
  });
}

export async function createStationAction(formData: FormData): Promise<void> {
  const vendorId = s(formData, "vendorId");
  const userId = await actor(vendorId);
  await run("/vendor/settings", async () => {
    await createStation(userId, vendorId, s(formData, "name"));
    return "Station added.";
  });
}

export async function addStaffAction(formData: FormData): Promise<void> {
  const vendorId = s(formData, "vendorId");
  const userId = await actor(vendorId);
  await run("/vendor/settings", async () => {
    const role = s(formData, "role");
    if (role !== "MANAGER" && role !== "KITCHEN" && role !== "PICKUP") return "Choose a role.";
    await addStaffByEmail(userId, vendorId, s(formData, "email"), role);
    return "Staff member added.";
  });
}

export async function removeStaffAction(formData: FormData): Promise<void> {
  const vendorId = s(formData, "vendorId");
  const userId = await actor(vendorId);
  await run("/vendor/settings", async () => {
    await removeStaff(userId, vendorId, s(formData, "userId"));
    return "Staff member removed.";
  });
}

/** The bell's "Mark all read": kitchen notifications of the signed-in user only. */
export async function markVendorNotificationsReadAction(formData: FormData): Promise<void> {
  const ctx = await requireContext("/vendor");
  if (ctx.memberships.length === 0) redirect("/vendor");
  await markVendorNotificationsRead(ctx.user.id);
  redirect(safePath(s(formData, "back")));
}
