export const TEST_DB_PORT = 54330;
export const TEST_DB_URL = `postgres://cadenro:cadenro-test@localhost:${TEST_DB_PORT}/cadenro_test`;

/** Deterministic, test-only environment. These values are not secrets and are never used outside tests. */
export function applyTestEnv(): void {
  Object.assign(process.env, {
    APP_URL: "http://localhost:3000",
    APP_ENV: "test",
    DATA_MODE: "demo",
    PAYMENT_MODE: "mock",
    DATABASE_URL: TEST_DB_URL,
    PICKUP_SIGNING_SECRET: "test-pickup-signing-secret-0123456789abcdef",
    JOB_AUTH_SECRET: "test-job-auth-secret-0123456789abcdef-xyz",
    HOLD_TTL_SECONDS: "600",
    PLATFORM_FEE_KOBO: "0",
  });
}
