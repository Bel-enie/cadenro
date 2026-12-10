import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { DomainError } from "./errors";

/**
 * Sign in with Google: the OpenID Connect server-side ("authorization code") flow as documented at
 * developers.google.com/identity/openid-connect/openid-connect. Pure helpers plus one network call, so the
 * route handlers stay thin and everything here is unit-testable without Google.
 *
 * - Authorization endpoint and token endpoint are the documented ones below.
 * - `state` (CSRF) and `nonce` (replay) are random per attempt, kept in a short-lived signed httpOnly cookie.
 * - The ID token arrives directly from Google's token endpoint over HTTPS, authenticated with our client
 *   secret; Google's guide states such a token can be trusted without verifying its signature. Its claims
 *   (iss, aud, exp, nonce, email_verified) are still checked before anything is trusted.
 */

export const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
export const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"] as const;
export const GOOGLE_STATE_COOKIE = "cadenro_google_oauth";
export const GOOGLE_CALLBACK_PATH = "/api/v1/auth/google/callback";
/** How long a sign-in attempt may take between leaving Cadenro and coming back. */
export const GOOGLE_STATE_TTL_SECONDS = 600;

export type AuthIntent = "sign-in" | "sign-up";

export interface GoogleAttempt {
  state: string;
  nonce: string;
  next: string;
  intent: AuthIntent;
  /** Epoch seconds. */
  exp: number;
}

const b64url = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");
const random = () => randomBytes(32).toString("base64url");

/** The callback URL registered in Google Cloud Console; derived from APP_URL so it is a single fixed value. */
export function googleRedirectUri(appUrl: string): string {
  return new URL(GOOGLE_CALLBACK_PATH, appUrl).toString();
}

export function newAttempt(next: string, intent: AuthIntent, nowSeconds = Math.floor(Date.now() / 1000)): GoogleAttempt {
  return { state: random(), nonce: random(), next, intent, exp: nowSeconds + GOOGLE_STATE_TTL_SECONDS };
}

/** Key for sealing the attempt cookie: derived from the client secret, so it exists exactly when Google sign-in does. */
const sealKey = (clientSecret: string) => createHmac("sha256", clientSecret).update("cadenro:google-oauth-state").digest();

export function sealAttempt(a: GoogleAttempt, clientSecret: string): string {
  const body = b64url(JSON.stringify(a));
  const mac = createHmac("sha256", sealKey(clientSecret)).update(body).digest("base64url");
  return `${body}.${mac}`;
}

/** Returns the attempt only if the cookie is intact and unexpired; otherwise null. */
export function openAttempt(sealed: string | undefined, clientSecret: string, nowSeconds = Math.floor(Date.now() / 1000)): GoogleAttempt | null {
  if (!sealed || sealed.length > 2048) return null;
  const [body, mac, extra] = sealed.split(".");
  if (!body || !mac || extra !== undefined) return null;
  const expected = createHmac("sha256", sealKey(clientSecret)).update(body).digest();
  const given = Buffer.from(mac, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const a = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as GoogleAttempt;
    if (typeof a.state !== "string" || typeof a.nonce !== "string" || typeof a.next !== "string" || typeof a.exp !== "number") return null;
    if (a.intent !== "sign-in" && a.intent !== "sign-up") return null;
    if (a.exp < nowSeconds) return null;
    return a;
  } catch {
    return null;
  }
}

/** Constant-time comparison for the `state` echoed back by Google. */
export function sameState(a: string | null | undefined, b: string): boolean {
  if (!a) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function googleAuthUrl(opts: { clientId: string; redirectUri: string; state: string; nonce: string }): string {
  const u = new URL(GOOGLE_AUTH_ENDPOINT);
  u.searchParams.set("client_id", opts.clientId);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", "openid email profile");
  u.searchParams.set("redirect_uri", opts.redirectUri);
  u.searchParams.set("state", opts.state);
  u.searchParams.set("nonce", opts.nonce);
  u.searchParams.set("prompt", "select_account");
  return u.toString();
}

export interface GoogleProfile {
  /** Google's stable account id. The only identifier Cadenro keys on. */
  sub: string;
  email: string;
  name: string;
}

/** Reasons a Google sign-in can fail, mapped to user-facing messages on the auth pages. */
export type GoogleFailure = "unavailable" | "cancelled" | "expired" | "failed" | "unverified" | "exists" | "disabled" | "rate_limited";

export class GoogleSignInError extends Error {
  constructor(public readonly reason: GoogleFailure, detail?: string) {
    super(detail ?? reason);
    this.name = "GoogleSignInError";
  }
}

function decodeJwtPayload(jwt: string): Record<string, unknown> {
  const parts = jwt.split(".");
  if (parts.length !== 3 || !parts[1]) throw new GoogleSignInError("failed", "ID token is not a JWT");
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    if (!payload || typeof payload !== "object") throw new Error("not an object");
    return payload as Record<string, unknown>;
  } catch {
    throw new GoogleSignInError("failed", "ID token payload is not JSON");
  }
}

/** Checks the claims Google's guide lists, plus the nonce we sent and a verified email. */
export function checkIdTokenClaims(claims: Record<string, unknown>, expect: { clientId: string; nonce: string; nowSeconds?: number }): GoogleProfile {
  const now = expect.nowSeconds ?? Math.floor(Date.now() / 1000);
  const skew = 60;
  if (!GOOGLE_ISSUERS.includes(claims.iss as (typeof GOOGLE_ISSUERS)[number])) throw new GoogleSignInError("failed", "unexpected issuer");
  const aud = claims.aud;
  if (!(aud === expect.clientId || (Array.isArray(aud) && aud.includes(expect.clientId)))) throw new GoogleSignInError("failed", "token is for another client");
  if (typeof claims.exp !== "number" || claims.exp + skew < now) throw new GoogleSignInError("expired", "ID token expired");
  if (typeof claims.iat === "number" && claims.iat - skew > now) throw new GoogleSignInError("failed", "ID token issued in the future");
  if (typeof claims.nonce !== "string" || !sameState(claims.nonce, expect.nonce)) throw new GoogleSignInError("failed", "nonce mismatch");
  if (typeof claims.sub !== "string" || claims.sub.length < 1 || claims.sub.length > 255) throw new GoogleSignInError("failed", "missing subject");
  const email = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new GoogleSignInError("unverified", "no usable email");
  if (claims.email_verified !== true && claims.email_verified !== "true") throw new GoogleSignInError("unverified", "email not verified");
  const rawName = typeof claims.name === "string" ? claims.name.trim() : "";
  const name = (rawName || email.split("@")[0] || "Cadenro user").slice(0, 80);
  return { sub: claims.sub, email, name };
}

/** Exchanges the authorization code at Google's token endpoint and returns the checked profile. */
export async function exchangeCodeForProfile(opts: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  nonce: string;
  fetchImpl?: typeof fetch;
}): Promise<GoogleProfile> {
  const doFetch = opts.fetchImpl ?? fetch;
  let res: Response;
  try {
    res = await doFetch(GOOGLE_TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({
        code: opts.code,
        client_id: opts.clientId,
        client_secret: opts.clientSecret,
        redirect_uri: opts.redirectUri,
        grant_type: "authorization_code",
      }).toString(),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
  } catch {
    throw new GoogleSignInError("failed", "token endpoint unreachable");
  }
  let body: { id_token?: unknown; error?: unknown } = {};
  try {
    body = (await res.json()) as typeof body;
  } catch {
    // fall through: handled below
  }
  if (!res.ok || typeof body.id_token !== "string") {
    // `error` is an OAuth error code such as invalid_grant; never log the code or tokens themselves.
    throw new GoogleSignInError("failed", `token exchange failed (${res.status}${typeof body.error === "string" ? ` ${body.error}` : ""})`);
  }
  return checkIdTokenClaims(decodeJwtPayload(body.id_token), { clientId: opts.clientId, nonce: opts.nonce });
}

/** Maps any error from the flow to a failure reason without leaking internals. */
export function failureReason(err: unknown): GoogleFailure {
  if (err instanceof GoogleSignInError) return err.reason;
  if (err instanceof DomainError && err.code === "RATE_LIMITED") return "rate_limited";
  return "failed";
}

export const GOOGLE_FAILURE_MESSAGES: Record<GoogleFailure, string> = {
  unavailable: "Google sign-in is not switched on for this deployment yet. Use your email and password.",
  cancelled: "Google sign-in was cancelled. You can try again or use your email and password.",
  expired: "That Google sign-in took too long. Please try again.",
  failed: "Google sign-in did not complete. Please try again, or use your email and password.",
  unverified: "Your Google account email is not verified, so Cadenro cannot use it. Verify it with Google or sign up with email.",
  exists:
    "This email already has a Cadenro password account. Sign in with your email and password; Google can’t take over an existing account.",
  disabled: "This account is disabled. Contact support if you think that is a mistake.",
  rate_limited: "Too many sign-in attempts. Wait a few minutes and try again.",
};

export function isGoogleFailure(v: unknown): v is GoogleFailure {
  return typeof v === "string" && v in GOOGLE_FAILURE_MESSAGES;
}
