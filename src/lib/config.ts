import { createHmac } from "node:crypto";
import { z } from "zod";

/**
 * Typed, fail-closed environment configuration.
 * Invalid mode combinations throw at boot instead of degrading silently (TRD §4, T37).
 */

export const DATA_MODES = ["demo", "pilot"] as const;
export const PAYMENT_MODES = ["mock", "novac_sandbox", "novac_live"] as const;
export type DataMode = (typeof DATA_MODES)[number];
export type PaymentMode = (typeof PAYMENT_MODES)[number];

/**
 * Novac (src/modules/payments/novac-provider.ts) implements the operations documented at developer.novacpayment.com
 * (docs/NOVAC_INTEGRATION.md). Live mode additionally requires pilot data, live keys and an explicit opt-in below.
 *
 * Documented production base URL; test and live share it and the key decides the environment. */
export const NOVAC_DEFAULT_BASE_URL = "https://api.novacpayment.com";
/** Documented source address of Novac webhooks (they say they may add to it with notice). */
export const NOVAC_DEFAULT_WEBHOOK_IPS = "18.233.137.110";

/** Treats an empty variable (KEY= in a .env file) as unset so defaults still apply. */
const optionalText = z.preprocess((v) => (v === "" ? undefined : v), z.string().optional());
const textWithDefault = (fallback: string) => z.preprocess((v) => (v === "" ? undefined : v), z.string().default(fallback));

const flag = z
  .enum(["true", "false"])
  .default("false")
  .transform((v) => v === "true");

const schema = z.object({
  APP_URL: z.url(),
  APP_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATA_MODE: z.enum(DATA_MODES),
  PAYMENT_MODE: z.enum(PAYMENT_MODES),
  DATABASE_URL: z.string().min(1),
  PICKUP_SIGNING_SECRET: z.string().min(32, "PICKUP_SIGNING_SECRET must be at least 32 characters"),
  JOB_AUTH_SECRET: z.string().min(32, "JOB_AUTH_SECRET must be at least 32 characters"),
  HOLD_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(600),
  PLATFORM_FEE_KOBO: z.coerce.number().int().min(0).max(100_000).default(0),
  NOVAC_API_BASE_URL: textWithDefault(NOVAC_DEFAULT_BASE_URL),
  NOVAC_PUBLIC_KEY: optionalText,
  NOVAC_SECRET_KEY: optionalText,
  NOVAC_WEBHOOK_ALLOWED_IPS: textWithDefault(NOVAC_DEFAULT_WEBHOOK_IPS),
  ENABLE_LIVE_CHECKOUT: flag,
  ENABLE_AI: flag,
  ENABLE_FORECAST: flag,
  GEMINI_API_KEY: z.string().optional(),
  // Sign in with Google (OpenID Connect, server-side code flow). Off unless both are set.
  GOOGLE_CLIENT_ID: optionalText,
  GOOGLE_CLIENT_SECRET: optionalText,
});

export type AppConfig = z.infer<typeof schema>;

export class ConfigError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid Cadenro configuration:\n - ${problems.join("\n - ")}`);
    this.name = "ConfigError";
  }
}

/** Pure validation so it can be unit tested with arbitrary env maps. */
export function parseConfig(env: Record<string, string | undefined>): AppConfig {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    throw new ConfigError(parsed.error.issues.map((i) => `${i.path.join(".") || "env"}: ${i.message}`));
  }
  const c = parsed.data;
  const problems: string[] = [];

  if (c.PAYMENT_MODE === "mock" && c.DATA_MODE !== "demo") {
    problems.push("PAYMENT_MODE=mock is only allowed with DATA_MODE=demo; mock payments must never touch pilot records.");
  }
  if (c.PAYMENT_MODE === "novac_live") {
    if (c.DATA_MODE !== "pilot") problems.push("PAYMENT_MODE=novac_live requires DATA_MODE=pilot.");
    if (!c.ENABLE_LIVE_CHECKOUT) problems.push("PAYMENT_MODE=novac_live requires ENABLE_LIVE_CHECKOUT=true (explicit opt-in).");
  }
  if (c.PAYMENT_MODE !== "mock") {
    if (!c.NOVAC_API_BASE_URL.startsWith("https://")) problems.push("NOVAC_API_BASE_URL must be an https:// URL for provider modes.");
    // Key prefixes as shown in Novac's documentation examples (nc_testpk_, nc_livepk_, nc_livesk_). A live key can never
    // be used in sandbox mode and a test key can never be used in live mode, so a swapped variable fails at boot.
    const pk = c.NOVAC_PUBLIC_KEY ?? "";
    const sk = c.NOVAC_SECRET_KEY ?? "";
    if (!pk) problems.push("NOVAC_PUBLIC_KEY is required for provider modes (it initialises hosted checkout).");
    if (!sk) problems.push("NOVAC_SECRET_KEY is required for provider modes (it verifies payments).");
    if (pk && !/^nc_(test|live)pk_/.test(pk)) problems.push("NOVAC_PUBLIC_KEY does not look like a Novac public key (nc_testpk_… or nc_livepk_…).");
    if (sk && !/^nc_(test|live)sk_/.test(sk)) problems.push("NOVAC_SECRET_KEY does not look like a Novac secret key (nc_testsk_… or nc_livesk_…).");
    if (c.PAYMENT_MODE === "novac_sandbox" && (pk.startsWith("nc_livepk_") || sk.startsWith("nc_livesk_"))) problems.push("PAYMENT_MODE=novac_sandbox refuses live Novac keys.");
    if (c.PAYMENT_MODE === "novac_live" && (!pk.startsWith("nc_livepk_") || !sk.startsWith("nc_livesk_"))) problems.push("PAYMENT_MODE=novac_live requires live Novac keys (nc_livepk_… and nc_livesk_…).");
    if (pk && sk && pk === sk) problems.push("NOVAC_PUBLIC_KEY and NOVAC_SECRET_KEY must differ.");
    if (!/^(\d{1,3}(\.\d{1,3}){3})(\s*,\s*\d{1,3}(\.\d{1,3}){3})*$/.test(c.NOVAC_WEBHOOK_ALLOWED_IPS.trim())) problems.push("NOVAC_WEBHOOK_ALLOWED_IPS must be a comma-separated list of IPv4 addresses.");
  }
  if (c.ENABLE_LIVE_CHECKOUT && c.PAYMENT_MODE !== "novac_live") {
    problems.push("ENABLE_LIVE_CHECKOUT=true is only meaningful with PAYMENT_MODE=novac_live.");
  }
  if (c.APP_ENV === "production" && !c.APP_URL.startsWith("https://")) {
    problems.push("APP_URL must use https:// in production.");
  }
  if (c.ENABLE_AI && !c.GEMINI_API_KEY) problems.push("ENABLE_AI=true requires GEMINI_API_KEY.");
  if (c.PICKUP_SIGNING_SECRET === c.JOB_AUTH_SECRET) problems.push("PICKUP_SIGNING_SECRET and JOB_AUTH_SECRET must differ.");

  if (problems.length) throw new ConfigError(problems);
  return c;
}

let cached: AppConfig | undefined;

/**
 * Derives a stable 64-hex-character secret from the database URL, which already carries the database
 * password and is at least as sensitive as anything derived from it. Demo mode only (see below).
 */
function deriveSecret(purpose: string, databaseUrl: string): string {
  return createHmac("sha256", databaseUrl).update(`cadenro:${purpose}`).digest("hex");
}

/**
 * Hosting conveniences, applied before validation and never overriding an explicit value.
 *
 * - Vercel's Postgres integrations expose POSTGRES_URL; Vercel knows its own public URL and environment.
 * - Missing DATA_MODE / PAYMENT_MODE default to the simulated side (demo + mock). Pilot and provider modes
 *   must always be set explicitly, so forgetting a variable can never move real money or real records.
 * - In demo mode only, missing PICKUP_SIGNING_SECRET / JOB_AUTH_SECRET are derived from the database URL so a
 *   demo deployment needs nothing beyond a connected database. Pilot mode still refuses to boot without
 *   explicit, distinct secrets.
 */
export function withPlatformDefaults(env: Record<string, string | undefined>): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = { ...env };
  if (!out.DATABASE_URL && out.POSTGRES_URL) out.DATABASE_URL = out.POSTGRES_URL;
  if (!out.DATA_MODE) out.DATA_MODE = "demo";
  if (!out.PAYMENT_MODE) out.PAYMENT_MODE = "mock";
  if (out.VERCEL) {
    if (!out.APP_ENV) out.APP_ENV = "production";
    if (!out.APP_URL) {
      const host = out.VERCEL_ENV === "production" ? out.VERCEL_PROJECT_PRODUCTION_URL : out.VERCEL_URL;
      if (host) out.APP_URL = `https://${host}`;
    }
  }
  if (out.DATA_MODE === "demo" && out.DATABASE_URL) {
    if (!out.PICKUP_SIGNING_SECRET) out.PICKUP_SIGNING_SECRET = deriveSecret("pickup-signing", out.DATABASE_URL);
    if (!out.JOB_AUTH_SECRET) out.JOB_AUTH_SECRET = deriveSecret("job-auth", out.DATABASE_URL);
  }
  return out;
}

/**
 * Why Google sign-in is off, or null when it is configured. An optional sign-in method never stops the app from
 * booting: a half-set or malformed client simply leaves the button disabled (and the reason on /admin/system).
 */
export function googleConfigProblem(c: AppConfig = config()): string | null {
  if (!c.GOOGLE_CLIENT_ID && !c.GOOGLE_CLIENT_SECRET) return "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not set.";
  if (!c.GOOGLE_CLIENT_ID || !c.GOOGLE_CLIENT_SECRET) return "Only one of GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET is set; both are needed.";
  if (!/^[A-Za-z0-9._-]+\.apps\.googleusercontent\.com$/.test(c.GOOGLE_CLIENT_ID)) return "GOOGLE_CLIENT_ID does not look like a Google OAuth client ID (…apps.googleusercontent.com).";
  return null;
}

/** Google sign-in is offered only when the deployment has a well-formed OAuth client configured. */
export function googleSignInEnabled(c: AppConfig = config()): boolean {
  return googleConfigProblem(c) === null;
}

export function config(): AppConfig {
  if (!cached) cached = parseConfig(withPlatformDefaults(process.env));
  return cached;
}

/** Test hook: forget the cached config after mutating process.env. */
export function resetConfigCache(): void {
  cached = undefined;
}
