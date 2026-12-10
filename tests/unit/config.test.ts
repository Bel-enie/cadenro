import { describe, expect, it } from "vitest";
import { ConfigError, parseConfig } from "@/lib/config";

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
  it("refuses Novac modes while the adapter is unimplemented", () => {
    expect(() => parseConfig({ ...base, PAYMENT_MODE: "novac_sandbox", NOVAC_API_BASE_URL: "https://example.invalid", NOVAC_API_KEY: "k" })).toThrow(/not implemented/);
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
