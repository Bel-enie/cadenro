import { cookies } from "next/headers";
import type { Membership } from "./auth";
import type { SessionContext } from "./session";

/** Which of the user's vendor memberships the vendor workspace is showing. Server-side membership is still re-checked on every action. */
export const VENDOR_COOKIE = "cadenro_vendor";

export async function currentVendorMembership(ctx: SessionContext): Promise<Membership | null> {
  const jar = await cookies();
  const selected = jar.get(VENDOR_COOKIE)?.value;
  return ctx.memberships.find((m) => m.vendorId === selected) ?? ctx.memberships[0] ?? null;
}

export async function rememberVendor(vendorId: string): Promise<void> {
  const jar = await cookies();
  jar.set(VENDOR_COOKIE, vendorId, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
}
