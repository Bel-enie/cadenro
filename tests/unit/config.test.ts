import { describe, expect, it } from "vitest";
import { ConfigError, parseConfig, withPlatformDefaults } from "@/lib/config";

const base = {
  APP_URL: "http://localhost:3000",
  APP_ENV: "development",
  DATA_MODE: "demo",
  PAYMENT_MODE: "mock",
  DATABASE_URL: "postgres://x",
  PICKUP_SIGNING_SECRET: "a".repeat(40),
  JOB_AUTH_SECRET: "b".repeat(40),
};

describe("T37: fail-closed configuration", () => {
  it("accepts demo + mock", () => {
    expect(parseConfig(base).PAYMENT_MODE).toBe("mock");
  });
  it("refuses mock payments in pilot mode", () => {
    expect(() => parseConfig({ ...base, DATA_MODE: "pilot" })).toThrow(ConfigError);
  });
  const testKeys = { NOVAC_PUBLIC_KEY: "nc_testpk_" + "p".repeat(30), NOVAC_SECRET_KEY: "nc_testsk_" + "s".repeat(30) };
  const liveKeys = { NOVAC_PUBLIC_KEY: "nc_livepk_" + "p".repeat(30), NOVAC_SECRET_KEY: "nc_livesk_" + "s".repeat(30) };
  it("accepts Novac sandbox with test keys and fills in the documented base URL and webhook source", () => {
    const c = parseConfig({ ...base, PAYMENT_MODE: "novac_sandbox", ...testKeys, NOVAC_API_BASE_URL: "", NOVAC_WEBHOOK_ALLOWED_IPS: "" });
    expect(c.NOVAC_API_BASE_URL).toBe("https://api.novacpayment.com");
    expect(c.NOVAC_WEBHOOK_ALLOWED_IPS).toBe("18.233.137.110");
  });
  it("refuses Novac modes without both keys, with malformed keys or with keys from the other environment", () => {
    expect(() => parseConfig({ ...base, PAYMENT_MODE: "novac_sandbox" })).toThrow(/NOVAC_PUBLIC_KEY is required/);
    expect(() => parseConfig({ ...base, PAYMENT_MODE: "novac_sandbox", NOVAC_PUBLIC_KEY: testKeys.NOVAC_PUBLIC_KEY })).toThrow(/NOVAC_SECRET_KEY is required/);
    expect(() => parseConfig({ ...base, PAYMENT_MODE: "novac_sandbox", ...testKeys, NOVAC_SECRET_KEY: "sk_wrong_format_000000000000" })).toThrow(/does not look like/);
    expect(() => parseConfig({ ...base, PAYMENT_MODE: "novac_sandbox", ...liveKeys })).toThrow(/refuses live Novac keys/);
    expect(() => parseConfig({ ...base, PAYMENT_MODE: "novac_sandbox", ...testKeys, NOVAC_API_BASE_URL: "http://api.novacpayment.com" })).toThrow(/https/);
    expect(() => parseConfig({ ...base, PAYMENT_MODE: "novac_sandbox", ...testKeys, NOVAC_WEBHOOK_ALLOWED_IPS: "not-an-ip" })).toThrow(/IPv4/);
  });
  it("live payments need pilot data, the explicit flag and live keys", () => {
    const pilot = { ...base, DATA_MODE: "pilot", APP_ENV: "production", APP_URL: "https://cadenro.example.invalid", PAYMENT_MODE: "novac_live" };
    expect(() => parseConfig({ ...pilot, ...liveKeys })).toThrow(/ENABLE_LIVE_CHECKOUT/);
    expect(() => parseConfig({ ...pilot, ...testKeys, ENABLE_LIVE_CHECKOUT: "true" })).toThrow(/requires live Novac keys/);
    expect(() => parseConfig({ ...base, PAYMENT_MODE: "novac_live", ...liveKeys, ENABLE_LIVE_CHECKOUT: "true" })).toThrow(/requires DATA_MODE=pilot/);
    expect(parseConfig({ ...pilot, ...liveKeys, ENABLE_LIVE_CHECKOUT: "true" }).PAYMENT_MODE).toBe("novac_live");
  });
  it("refuses live checkout without pilot mode and the explicit flag", () => {
    expect(() => parseConfig({ ...base, PAYMENT_MODE: "novac_live" })).toThrow(ConfigError);
  });
  it("requires https in production", () => {
    expect(() => parseConfig({ ...base, APP_ENV: "production" })).toThrow(/https/);
  });
  it("requires long, distinct secrets", () => {
    expect(() => parseConfig({ ...base, JOB_AUTH_SECRET: "short" })).toThrow(ConfigError);
    expect(() => parseConfig({ ...base, JOB_AUTH_SECRET: base.PICKUP_SIGNING_SECRET })).toThrow(/must differ/);
  });
});

describe("platform defaults (applied before validation)", () => {
  const dbUrl = "postgres://user:s3cret@db.example.invalid/cadenro";

  it("a demo deployment needs only a database: modes default to demo + mock and secrets are derived, distinct and stable", () => {
    const a = withPlatformDefaults({ POSTGRES_URL: dbUrl, VERCEL: "1", VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "cadenro.example.invalid" });
    const b = withPlatformDefaults({ POSTGRES_URL: dbUrl, VERCEL: "1", VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "cadenro.example.invalid" });
    expect(a.DATABASE_URL).toBe(dbUrl);
    expect(a.DATA_MODE).toBe("demo");
    expect(a.PAYMENT_MODE).toBe("mock");
    expect(a.APP_ENV).toBe("production");
    expect(a.APP_URL).toBe("https://cadenro.example.invalid");
    expect(a.PICKUP_SIGNING_SECRET).toMatch(/^[0-9a-f]{64}$/);
    expect(a.JOB_AUTH_SECRET).toMatch(/^[0-9a-f]{64}$/);
    expect(a.PICKUP_SIGNING_SECRET).not.toBe(a.JOB_AUTH_SECRET);
    expect(a.PICKUP_SIGNING_SECRET).toBe(b.PICKUP_SIGNING_SECRET);
    expect(() => parseConfig(a)).not.toThrow();
  });

  it("never overrides explicit values", () => {
    const out = withPlatformDefaults({ ...base, DATABASE_URL: dbUrl, POSTGRES_URL: "postgres://other", VERCEL: "1", VERCEL_URL: "preview.example.invalid" });
    expect(out.DATABASE_URL).toBe(dbUrl);
    expect(out.APP_URL).toBe(base.APP_URL);
    expect(out.APP_ENV).toBe("development");
    expect(out.PICKUP_SIGNING_SECRET).toBe(base.PICKUP_SIGNING_SECRET);
    expect(out.JOB_AUTH_SECRET).toBe(base.JOB_AUTH_SECRET);
  });

  it("pilot mode gets no derived secrets and still fails closed without explicit ones", () => {
    const out = withPlatformDefaults({ DATA_MODE: "pilot", DATABASE_URL: dbUrl, APP_URL: "https://cadenro.example.invalid" });
    expect(out.PICKUP_SIGNING_SECRET).toBeUndefined();
    expect(out.JOB_AUTH_SECRET).toBeUndefined();
    expect(() => parseConfig(out)).toThrow(ConfigError);
  });
});
