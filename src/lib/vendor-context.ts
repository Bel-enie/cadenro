import { cookies } from "next/headers";
import { latestPaidVendorId, type Membership } from "./auth";
import type { SessionContext } from "./session";

/** Which of the user's vendor memberships the vendor workspace is showing. Server-side membership is still re-checked on every action. */
export const VENDOR_COOKIE = "cadenro_vendor";

/**
 * The kitchen chosen with the switcher (sign-in also sets it to the most recently paid kitchen); without a
 * choice, for someone with several kitchens, the one with the most recently verified payment.
 */
export async function currentVendorMembership(ctx: SessionContext): Promise<Membership | null> {
  const jar = await cookies();
  const selected = jar.get(VENDOR_COOKIE)?.value;
  const chosen = ctx.memberships.find((m) => m.vendorId === selected);
  if (chosen) return chosen;
  if (ctx.memberships.length < 2) return ctx.memberships[0] ?? null;
  const latest = await latestPaidVendorId(ctx.memberships.map((m) => m.vendorId));
  return ctx.memberships.find((m) => m.vendorId === latest) ?? ctx.memberships[0] ?? null;
}

export async function rememberVendor(vendorId: string): Promise<void> {
  const jar = await cookies();
  jar.set(VENDOR_COOKIE, vendorId, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
}
