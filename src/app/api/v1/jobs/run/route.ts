import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { ok, route } from "@/lib/api";
import { config } from "@/lib/config";
import { DomainError } from "@/lib/errors";
import { runJobsOnce } from "@/modules/jobs";

/** Scheduler entry point (Vercel Cron or any runner). Bearer JOB_AUTH_SECRET; idempotent. */
async function run(req: NextRequest) {
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const expected = config().JOB_AUTH_SECRET;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new DomainError("UNAUTHENTICATED", "Job secret missing or wrong.");
  return ok(await runJobsOnce());
}

export const POST = route(run);
export const GET = route(run);
