import { describe, expect, it, vi } from "vitest";
import {
  checkIdTokenClaims,
  exchangeCodeForProfile,
  failureReason,
  GOOGLE_AUTH_ENDPOINT,
  GOOGLE_TOKEN_ENDPOINT,
  googleAuthUrl,
  googleRedirectUri,
  GoogleSignInError,
  newAttempt,
  openAttempt,
  sameState,
  sealAttempt,
} from "@/lib/google-oauth";
import { DomainError } from "@/lib/errors";
import { googleConfigProblem, parseConfig } from "@/lib/config";

const SECRET = "test-google-client-secret";
const CLIENT_ID = "1234567890-abcdef.apps.googleusercontent.com";
const NOW = 1_800_000_000;

const claims = (over: Record<string, unknown> = {}) => ({
  iss: "https://accounts.google.com",
  aud: CLIENT_ID,
  sub: "110169484474386276334",
  email: "Ada.Student@Example.com",
  email_verified: true,
  name: "Ada Student",
  iat: NOW - 5,
  exp: NOW + 3600,
  nonce: "the-nonce",
  ...over,
});
const jwt = (payload: object) =>
  [Buffer.from('{"alg":"RS256"}').toString("base64url"), Buffer.from(JSON.stringify(payload)).toString("base64url"), "sig"].join(".");

describe("Google sign-in attempt cookie", () => {
  it("round-trips an attempt sealed with the client secret", () => {
    const a = newAttempt("/app/orders", "sign-up", NOW);
    const opened = openAttempt(sealAttempt(a, SECRET), SECRET, NOW + 10);
    expect(opened).toEqual(a);
    expect(a.state).not.toEqual(a.nonce);
    expect(a.state.length).toBeGreaterThanOrEqual(43);
  });

  it("rejects a tampered, foreign, expired or malformed cookie", () => {
    const a = newAttempt("/app", "sign-in", NOW);
    const sealed = sealAttempt(a, SECRET);
    const [body, mac] = sealed.split(".");
    const forged = Buffer.from(JSON.stringify({ ...a, next: "/admin" })).toString("base64url");
    expect(openAttempt(`${forged}.${mac}`, SECRET, NOW)).toBeNull();
    expect(openAttempt(sealed, "another-secret", NOW)).toBeNull();
    expect(openAttempt(sealed, SECRET, a.exp + 1)).toBeNull();
    expect(openAttempt(`${body}`, SECRET, NOW)).toBeNull();
    expect(openAttempt(`${sealed}.extra`, SECRET, NOW)).toBeNull();
    expect(openAttempt(undefined, SECRET, NOW)).toBeNull();
  });

  it("compares state in constant time and refuses missing values", () => {
    expect(sameState("abc", "abc")).toBe(true);
    expect(sameState("abd", "abc")).toBe(false);
    expect(sameState("ab", "abc")).toBe(false);
    expect(sameState(null, "abc")).toBe(false);
  });
});

describe("Google authorization request", () => {
  it("targets the documented endpoint with the OpenID scopes, state and nonce", () => {
    const u = new URL(googleAuthUrl({ clientId: CLIENT_ID, redirectUri: googleRedirectUri("https://cadenro.example"), state: "s1", nonce: "n1" }));
    expect(`${u.origin}${u.pathname}`).toBe(GOOGLE_AUTH_ENDPOINT);
    expect(Object.fromEntries(u.searchParams)).toEqual({
      client_id: CLIENT_ID,
      response_type: "code",
      scope: "openid email profile",
      redirect_uri: "https://cadenro.example/api/v1/auth/google/callback",
      state: "s1",
      nonce: "n1",
      prompt: "select_account",
    });
  });
});

describe("ID token claim checks", () => {
  const expect_ = { clientId: CLIENT_ID, nonce: "the-nonce", nowSeconds: NOW };

  it("accepts a valid token and keys on sub with a normalised email", () => {
    expect(checkIdTokenClaims(claims(), expect_)).toEqual({ sub: "110169484474386276334", email: "ada.student@example.com", name: "Ada Student" });
    expect(checkIdTokenClaims(claims({ iss: "accounts.google.com" }), expect_).sub).toBe("110169484474386276334");
  });

  it.each([
    ["another issuer", { iss: "https://evil.example" }, "failed"],
    ["another client", { aud: "other.apps.googleusercontent.com" }, "failed"],
    ["expired", { exp: NOW - 120 }, "expired"],
    ["issued in the future", { iat: NOW + 600 }, "failed"],
    ["replayed nonce", { nonce: "old-nonce" }, "failed"],
    ["no nonce", { nonce: undefined }, "failed"],
    ["no subject", { sub: undefined }, "failed"],
    ["unverified email", { email_verified: false }, "unverified"],
    ["no email", { email: undefined }, "unverified"],
  ])("refuses a token with %s", (_label, over, reason) => {
    try {
      checkIdTokenClaims(claims(over), expect_);
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(GoogleSignInError);
      expect((err as GoogleSignInError).reason).toBe(reason);
    }
  });

  it("falls back to the email name when Google sends no display name", () => {
    expect(checkIdTokenClaims(claims({ name: "  " }), expect_).name).toBe("ada.student");
  });
});

describe("code exchange", () => {
  const base = { code: "4/abc", clientId: CLIENT_ID, clientSecret: SECRET, redirectUri: "https://cadenro.example/api/v1/auth/google/callback", nonce: "the-nonce" };

  it("posts the documented form fields to the token endpoint and returns the checked profile", async () => {
    const live = claims({ exp: Math.floor(Date.now() / 1000) + 3600, iat: Math.floor(Date.now() / 1000) });
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ id_token: jwt(live), access_token: "ya29.x" }), { status: 200 }));
    const profile = await exchangeCodeForProfile({ ...base, fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(profile.sub).toBe("110169484474386276334");
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(GOOGLE_TOKEN_ENDPOINT);
    expect(init.method).toBe("POST");
    expect(Object.fromEntries(new URLSearchParams(String(init.body)))).toEqual({
      code: "4/abc",
      client_id: CLIENT_ID,
      client_secret: SECRET,
      redirect_uri: base.redirectUri,
      grant_type: "authorization_code",
    });
  });

  it("turns a rejected code or an unreachable Google into a failure, never a session", async () => {
    const rejected = vi.fn(async () => new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 }));
    await expect(exchangeCodeForProfile({ ...base, fetchImpl: rejected as unknown as typeof fetch })).rejects.toMatchObject({ reason: "failed" });
    const down = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(exchangeCodeForProfile({ ...base, fetchImpl: down as unknown as typeof fetch })).rejects.toMatchObject({ reason: "failed" });
    const notJwt = vi.fn(async () => new Response(JSON.stringify({ id_token: "nope" }), { status: 200 }));
    await expect(exchangeCodeForProfile({ ...base, fetchImpl: notJwt as unknown as typeof fetch })).rejects.toMatchObject({ reason: "failed" });
  });

  it("maps rate limits and unknown errors to safe reasons", () => {
    expect(failureReason(new DomainError("RATE_LIMITED", "slow down"))).toBe("rate_limited");
    expect(failureReason(new Error("db down"))).toBe("failed");
  });
});

describe("Google configuration", () => {
  const env = {
    APP_URL: "http://localhost:3000",
    DATA_MODE: "demo",
    PAYMENT_MODE: "mock",
    DATABASE_URL: "postgres://x",
    PICKUP_SIGNING_SECRET: "p".repeat(32),
    JOB_AUTH_SECRET: "j".repeat(32),
  };
  it("is off without a client, on with a well-formed one, and never blocks boot", () => {
    expect(googleConfigProblem(parseConfig(env))).toMatch(/not set/);
    expect(googleConfigProblem(parseConfig({ ...env, GOOGLE_CLIENT_ID: CLIENT_ID }))).toMatch(/both are needed/);
    expect(googleConfigProblem(parseConfig({ ...env, GOOGLE_CLIENT_ID: "nope", GOOGLE_CLIENT_SECRET: SECRET }))).toMatch(/does not look like/);
    expect(googleConfigProblem(parseConfig({ ...env, GOOGLE_CLIENT_ID: CLIENT_ID, GOOGLE_CLIENT_SECRET: SECRET }))).toBeNull();
  });
});
