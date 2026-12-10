/**
 * Development convenience only: tick the background jobs every 15s inside `next dev`.
 * Correctness never depends on this (expiry and redemption are checked against DB state and clock);
 * it just keeps displayed capacity and notifications fresh without a separate terminal.
 * Deployed environments call /api/v1/jobs/run from a scheduler instead.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.APP_ENV === "production" || process.env.CADENRO_DEV_JOBS === "false") return;
  const g = globalThis as unknown as { __cadenroJobTicker?: NodeJS.Timeout };
  if (g.__cadenroJobTicker) return;
  const { runJobsOnce } = await import("@/modules/jobs");
  g.__cadenroJobTicker = setInterval(() => {
    runJobsOnce().catch((err) => console.error("[jobs]", err instanceof Error ? err.message : err));
  }, 15_000);
  g.__cadenroJobTicker.unref?.();
}
