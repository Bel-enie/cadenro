import { NextResponse, type NextRequest } from "next/server";
import { clientIp } from "@/lib/api";
import { rateLimit } from "@/lib/auth";
import { config, googleSignInEnabled } from "@/lib/config";
import {
  GOOGLE_STATE_COOKIE,
  GOOGLE_STATE_TTL_SECONDS,
  failureReason,
  googleAuthUrl,
  googleRedirectUri,
  newAttempt,
  sealAttempt,
  type AuthIntent,
} from "@/lib/google-oauth";
import { safeNextPath } from "@/lib/redirects";
import { backToAuthPage, stateCookieOptions } from "../shared";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/auth/google/start?intent=sign-in|sign-up&next=/path
 * Starts "Continue with Google": records a sealed attempt (state, nonce, return path) in a short-lived httpOnly
 * cookie and sends the browser to Google's documented authorization endpoint.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  const c = config();
  const sp = req.nextUrl.searchParams;
  const intent: AuthIntent = sp.get("intent") === "sign-up" ? "sign-up" : "sign-in";
  const next = safeNextPath(sp.get("next"), "");
  if (!googleSignInEnabled(c)) return backToAuthPage(intent, next, "unavailable");

  // The attempt cookie must be set on the host Google will send the browser back to (the registered redirect URI).
  const canonical = new URL(c.APP_URL);
  const host = (req.headers.get("x-forwarded-host") ?? req.nextUrl.host).split(",")[0]?.trim().toLowerCase();
  if (host && host !== canonical.host.toLowerCase() && sp.get("canon") !== "1") {
    const there = new URL(req.nextUrl.pathname, canonical);
    sp.forEach((v, k) => there.searchParams.set(k, v));
    there.searchParams.set("canon", "1");
    return NextResponse.redirect(there, 303);
  }

  try {
    await rateLimit(`google-start:${clientIp(req)}`, 30, 600);
  } catch (err) {
    return backToAuthPage(intent, next, failureReason(err));
  }
  const attempt = newAttempt(next, intent);
  const res = NextResponse.redirect(
    googleAuthUrl({ clientId: c.GOOGLE_CLIENT_ID!, redirectUri: googleRedirectUri(c.APP_URL), state: attempt.state, nonce: attempt.nonce }),
    303,
  );
  res.cookies.set(GOOGLE_STATE_COOKIE, sealAttempt(attempt, c.GOOGLE_CLIENT_SECRET!), stateCookieOptions(GOOGLE_STATE_TTL_SECONDS));
  res.headers.set("Cache-Control", "no-store");
  return res;
}
