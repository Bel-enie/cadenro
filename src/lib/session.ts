import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { config } from "./config";
import { getSessionUser, listMemberships, platformRoles, SESSION_COOKIE, type Membership, type PlatformRole, type SessionUser } from "./auth";

/** Next.js request-scoped session helpers. All role checks still happen server-side in the modules. */

export async function currentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  return getSessionUser(jar.get(SESSION_COOKIE)?.value);
}

export interface SessionContext {
  user: SessionUser;
  memberships: Membership[];
  platformRoles: PlatformRole[];
}

export async function currentContext(): Promise<SessionContext | null> {
  const user = await currentUser();
  if (!user) return null;
  const [memberships, roles] = await Promise.all([listMemberships(user.id), platformRoles(user.id)]);
  return { user, memberships, platformRoles: roles };
}

export async function requireContext(nextPath: string): Promise<SessionContext> {
  const ctx = await currentContext();
  if (!ctx) redirect(`/auth/sign-in?next=${encodeURIComponent(nextPath)}`);
  return ctx;
}

/** Cookie attributes for the session token, shared by server actions and route handlers that build a response. */
export function sessionCookieOptions(expiresAt: Date) {
  return { httpOnly: true, sameSite: "lax" as const, secure: config().APP_ENV === "production", path: "/", expires: expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: config().APP_ENV === "production", path: "/", maxAge: 0 });
}

/** Default landing page for a user id (same rule as homeFor), for flows that have no request session yet. */
export async function homeForUser(userId: string): Promise<string> {
  const [memberships, roles] = await Promise.all([listMemberships(userId), platformRoles(userId)]);
  return memberships.length > 0 ? "/vendor" : roles.length > 0 ? "/admin" : "/app";
}

/** Where a signed-in user lands by default: vendor staff → /vendor, platform staff → /admin, else /app. */
export function homeFor(ctx: SessionContext): string {
  if (ctx.memberships.length > 0) return "/vendor";
  if (ctx.platformRoles.length > 0) return "/admin";
  return "/app";
}
