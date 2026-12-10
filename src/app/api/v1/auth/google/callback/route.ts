import { NextResponse, type NextRequest } from "next/server";
import { clientIp } from "@/lib/api";
import { createSession, findOrCreateGoogleUser, rateLimit, SESSION_COOKIE } from "@/lib/auth";
import { config, googleSignInEnabled } from "@/lib/config";
import {
  GOOGLE_STATE_COOKIE,
  exchangeCodeForProfile,
  failureReason,
  googleRedirectUri,
  openAttempt,
  sameState,
} from "@/lib/google-oauth";
import { safeNextPath } from "@/lib/redirects";
import { homeForUser, sessionCookieOptions } from "@/lib/session";
import { backToAuthPage, stateCookieOptions } from "../shared";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/auth/google/callback — Google's redirect target.
 * Checks the sealed attempt and `state`, exchanges the code server-to-server, checks the ID token claims, then
 * signs into (or creates) the account keyed on Google's `sub`. Every failure returns to the auth page with a
 * reason code; nothing about the code, tokens or profile is logged.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  const c = config();
  const attempt = c.GOOGLE_CLIENT_SECRET ? openAttempt(req.cookies.get(GOOGLE_STATE_COOKIE)?.value, c.GOOGLE_CLIENT_SECRET) : null;
  const intent = attempt?.intent ?? "sign-in";
  const next = safeNextPath(attempt?.next, "");
  if (!googleSignInEnabled(c)) return backToAuthPage(intent, next, "unavailable");
  if (!attempt) return backToAuthPage(intent, next, "expired");

  const sp = req.nextUrl.searchParams;
  if (!sameState(sp.get("state"), attempt.state)) return backToAuthPage(intent, next, "failed");
  const error = sp.get("error");
  if (error) return backToAuthPage(intent, next, error === "access_denied" ? "cancelled" : "failed");
  const code = sp.get("code");
  if (!code || code.length > 4096) return backToAuthPage(intent, next, "failed");

  try {
    await rateLimit(`google-callback:${clientIp(req)}`, 30, 600);
    const profile = await exchangeCodeForProfile({
      code,
      clientId: c.GOOGLE_CLIENT_ID!,
      clientSecret: c.GOOGLE_CLIENT_SECRET!,
      redirectUri: googleRedirectUri(c.APP_URL),
      nonce: attempt.nonce,
    });
    const account = await findOrCreateGoogleUser(profile);
    if (!account.ok) return backToAuthPage(intent, next, account.reason);
    const session = await createSession(account.userId);
    const target = next || (await homeForUser(account.userId));
    const res = NextResponse.redirect(new URL(target, c.APP_URL), 303);
    res.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
    res.cookies.set(GOOGLE_STATE_COOKIE, "", stateCookieOptions(0));
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch (err) {
    const reason = failureReason(err);
    if (reason === "failed") console.warn("[google-signin]", err instanceof Error ? err.message : "unexpected error");
    return backToAuthPage(intent, next, reason);
  }
}
