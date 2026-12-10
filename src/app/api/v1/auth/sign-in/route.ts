import { z } from "zod";
import { assertSameOrigin, clientIp, ok, readJson, route } from "@/lib/api";
import { authenticate, createSession, rateLimit } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { currentContext, setSessionCookie } from "@/lib/session";

export const dynamic = "force-dynamic";

/** POST { email, password } — JSON sign-in for API clients and the smoke test. Same cookie session as the web form. */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const body = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) }).safeParse(await readJson(req));
  if (!body.success) throw new DomainError("VALIDATION_ERROR", "Email and password are required.");
  await rateLimit(`login-ip:${clientIp(req)}`, 30, 600);
  await rateLimit(`login:${body.data.email.toLowerCase()}`, 10, 600);
  const userId = await authenticate(body.data.email, body.data.password);
  if (!userId) throw new DomainError("UNAUTHENTICATED", "That email and password do not match.");
  const session = await createSession(userId);
  await setSessionCookie(session.token, session.expiresAt);
  const ctx = await currentContext();
  return ok({ user: ctx ? { id: ctx.user.id, email: ctx.user.email, displayName: ctx.user.displayName } : null, memberships: ctx?.memberships ?? [], platformRoles: ctx?.platformRoles ?? [], expiresAt: session.expiresAt.toISOString() });
});
