import { redirect } from "next/navigation";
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
