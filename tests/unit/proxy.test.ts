import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { canonicalUrl, proxy } from "@/proxy";

const KEYS = ["VERCEL", "VERCEL_ENV", "APP_URL", "VERCEL_PROJECT_PRODUCTION_URL"] as const;
const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const k of KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
});
afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

function get(url: string, forwardedHost?: string): NextRequest {
  return new NextRequest(url, { headers: forwardedHost ? { "x-forwarded-host": forwardedHost } : {} });
}

function production(appUrl?: string, platformHost = "cadenro-mu.vercel.app"): void {
  process.env.VERCEL = "1";
  process.env.VERCEL_ENV = "production";
  process.env.VERCEL_PROJECT_PRODUCTION_URL = platformHost;
  if (appUrl) process.env.APP_URL = appUrl;
}

describe("canonical host redirect (src/proxy.ts)", () => {
  it("is inactive outside Vercel production", () => {
    expect(canonicalUrl({})).toBeNull();
    expect(canonicalUrl({ VERCEL: "1", VERCEL_ENV: "preview", APP_URL: "https://cadenro.vercel.app" })).toBeNull();
    expect(proxy(get("https://cadenro-mu.vercel.app/")).status).toBe(200);
    process.env.VERCEL = "1";
    process.env.VERCEL_ENV = "preview";
    process.env.APP_URL = "https://cadenro.vercel.app";
    expect(proxy(get("https://cadenro-mu.vercel.app/")).status).toBe(200);
  });

  it("sends the other .vercel.app hostnames to APP_URL, keeping path and query", () => {
    production("https://cadenro.vercel.app");
    const res = proxy(get("https://cadenro-mu.vercel.app/vendors/riverside?day=2026-12-11", "cadenro-mu.vercel.app"));
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("https://cadenro.vercel.app/vendors/riverside?day=2026-12-11");
    const team = proxy(get("https://cadenro-eniola-akingbades-projects.vercel.app/app"));
    expect(team.status).toBe(308);
    expect(team.headers.get("location")).toBe("https://cadenro.vercel.app/app");
  });

  it("leaves the canonical host and hostnames outside .vercel.app alone", () => {
    production("https://cadenro.vercel.app");
    expect(proxy(get("https://cadenro.vercel.app/marketplace", "cadenro.vercel.app")).status).toBe(200);
    expect(proxy(get("https://CADENRO.vercel.app/marketplace", "CADENRO.vercel.app")).status).toBe(200);
    expect(proxy(get("https://cadenro.example/marketplace", "cadenro.example")).status).toBe(200);
  });

  it("falls back to the platform production hostname when APP_URL is unset, like withPlatformDefaults", () => {
    production(undefined, "cadenro-mu.vercel.app");
    expect(canonicalUrl(process.env)?.href).toBe("https://cadenro-mu.vercel.app/");
    const res = proxy(get("https://cadenro.vercel.app/", "cadenro.vercel.app"));
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("https://cadenro-mu.vercel.app/");
    expect(proxy(get("https://cadenro-mu.vercel.app/", "cadenro-mu.vercel.app")).status).toBe(200);
  });

  it("ignores an unparsable APP_URL rather than redirecting somewhere odd", () => {
    production("not a url");
    expect(canonicalUrl(process.env)).toBeNull();
    expect(proxy(get("https://cadenro-mu.vercel.app/")).status).toBe(200);
  });

  it("passes the requested path to layouts, so sign-in can return a visitor to the cart; a client-sent value is overwritten", () => {
    const req = new NextRequest("https://cadenro.vercel.app/app/cart?from=nav", { headers: { "x-cadenro-path": "//evil.example" } });
    const res = proxy(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-request-x-cadenro-path")).toBe("/app/cart?from=nav");
  });
});
