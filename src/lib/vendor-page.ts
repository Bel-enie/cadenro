import { redirect } from "next/navigation";
import { one } from "./db";
import { localDateWAT } from "./time";
import type { Membership, VendorRole } from "./auth";
import { requireContext, type SessionContext } from "./session";
import { currentVendorMembership } from "./vendor-context";

/** Resolves the signed-in staff member's current vendor; redirects users without the needed role. Module calls re-check anyway. */
export async function vendorPage(path: string, roles?: readonly VendorRole[]): Promise<{ ctx: SessionContext; m: Membership }> {
  const ctx = await requireContext(path);
  const m = await currentVendorMembership(ctx);
  if (!m) redirect("/vendor");
  if (roles && !roles.includes(m.role)) redirect("/vendor?error=" + encodeURIComponent("Your role does not include that page."));
  return { ctx, m };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The service date a vendor page shows. An explicit `?date=` wins; otherwise today, unless the kitchen has no
 * service day today and one is scheduled later, in which case that next day is shown and `fellBack` is true.
 */
export async function serviceDateFor(vendorId: string, requested: string | undefined): Promise<{ date: string; fellBack: boolean }> {
  if (requested && DATE_RE.test(requested)) return { date: requested, fellBack: false };
  const today = localDateWAT();
  const next = await one<{ local_date: string }>("select local_date::text from service_days where vendor_id = $1 and local_date >= $2::date order by local_date limit 1", [vendorId, today]);
  if (!next || next.local_date === today) return { date: today, fellBack: false };
  return { date: next.local_date, fellBack: true };
}
