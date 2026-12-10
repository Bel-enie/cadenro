import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/config", () => ({ config: () => ({ APP_URL: "https://canonical.example" }) }));
vi.mock("@/lib/session", () => ({ currentUser: async () => null }));

import { assertSameOrigin } from "@/lib/api";

function post(headers: Record<string, string>, url = "https://alias.example/api/v1/orders/hold"): NextRequest {
  return new NextRequest(url, { method: "POST", headers });
}

describe("assertSameOrigin (CSRF check for cookie-backed mutations)", () => {
  it("accepts a missing Origin: non-browser clients carry no ambient cookies", () => {
    expect(() => assertSameOrigin(post({}))).not.toThrow();
  });

  it("accepts the configured APP_URL origin whatever host the request came in on", () => {
    expect(() => assertSameOrigin(post({ origin: "https://canonical.example", host: "alias.example" }))).not.toThrow();
  });

  it("accepts an Origin equal to the host the request was addressed to (alias hostnames)", () => {
    expect(() => assertSameOrigin(post({ origin: "https://alias.example", host: "alias.example", "x-forwarded-proto": "https" }))).not.toThrow();
    // behind a proxy the public host arrives in x-forwarded-host
    expect(() =>
      assertSameOrigin(post({ origin: "https://alias.example", host: "10.0.0.5:3000", "x-forwarded-host": "alias.example", "x-forwarded-proto": "https" })),
    ).not.toThrow();
    // local development: plain http on both sides, no forwarded headers
    expect(() => assertSameOrigin(post({ origin: "http://localhost:3000", host: "localhost:3000" }, "http://localhost:3000/api/v1/orders/hold"))).not.toThrow();
  });

  it("refuses a foreign origin, including look-alike and sibling hostnames", () => {
    expect(() => assertSameOrigin(post({ origin: "https://evil.example", host: "alias.example" }))).toThrow(/Cross-origin/);
    expect(() => assertSameOrigin(post({ origin: "https://alias.example.evil.net", host: "alias.example" }))).toThrow(/Cross-origin/);
    expect(() => assertSameOrigin(post({ origin: "https://other-alias.example", host: "alias.example" }))).toThrow(/Cross-origin/);
  });

  it("refuses a scheme downgrade and malformed Origins", () => {
    expect(() => assertSameOrigin(post({ origin: "http://alias.example", host: "alias.example", "x-forwarded-proto": "https" }))).toThrow(/Cross-origin/);
    expect(() => assertSameOrigin(post({ origin: "null", host: "alias.example" }))).toThrow(/Cross-origin/);
    expect(() => assertSameOrigin(post({ origin: "not a url", host: "alias.example" }))).toThrow(/Cross-origin/);
  });
});
