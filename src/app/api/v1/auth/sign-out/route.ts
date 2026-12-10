import { cookies } from "next/headers";
import { assertSameOrigin, ok, route } from "@/lib/api";
import { revokeSession, SESSION_COOKIE } from "@/lib/auth";
import { clearSessionCookie } from "@/lib/session";

export const dynamic = "force-dynamic";

export const POST = route(async (req) => {
  assertSameOrigin(req);
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await revokeSession(token);
  await clearSessionCookie();
  return ok({ signedOut: true });
});
