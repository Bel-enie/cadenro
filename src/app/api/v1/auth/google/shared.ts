import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { GOOGLE_STATE_COOKIE, type AuthIntent, type GoogleFailure } from "@/lib/google-oauth";

/** The attempt cookie only travels to the Google routes. */
export const STATE_COOKIE_PATH = "/api/v1/auth/google";

export function stateCookieOptions(maxAge: number) {
  return { httpOnly: true, sameSite: "lax" as const, secure: config().APP_ENV === "production", path: STATE_COOKIE_PATH, maxAge };
}

/** Back to the sign-in or sign-up page with a failure code the page turns into a message. */
export function backToAuthPage(intent: AuthIntent, next: string, reason: GoogleFailure): NextResponse {
  const url = new URL(`/auth/${intent}`, config().APP_URL);
  url.searchParams.set("google", reason);
  if (next) url.searchParams.set("next", next);
  const res = NextResponse.redirect(url, 303);
  res.cookies.set(GOOGLE_STATE_COOKIE, "", stateCookieOptions(0));
  res.headers.set("Cache-Control", "no-store");
  return res;
}
