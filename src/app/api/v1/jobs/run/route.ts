import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { ok, route } from "@/lib/api";
import { config } from "@/lib/config";
import { DomainError } from "@/lib/errors";
import { runJobsOnce } from "@/modules/jobs";

function matches(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Scheduler entry point (Vercel Cron or any runner). Idempotent.
 * Accepts `Authorization: Bearer <JOB_AUTH_SECRET>`; Vercel Cron sends its own CRON_SECRET as the bearer,
 * so that is accepted too when it is set and at least 32 characters long.
 */
async function run(req: NextRequest) {
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const cron = process.env.CRON_SECRET;
  const accepted = [config().JOB_AUTH_SECRET, ...(cron && cron.length >= 32 ? [cron] : [])];
  if (!given || !accepted.some((s) => matches(given, s))) throw new DomainError("UNAUTHENTICATED", "Job secret missing or wrong.");
  return ok(await runJobsOnce());
}

export const POST = route(run);
export const GET = route(run);
