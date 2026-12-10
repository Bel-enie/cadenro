import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { config } from "./config";
import { DomainError, isDomainError } from "./errors";
import { currentUser } from "./session";
import type { SessionUser } from "./auth";

/** Route-handler helpers: typed envelopes, error mapping, auth and idempotency header checks (TRD §9). */

const PRIVATE_HEADERS = { "Cache-Control": "no-store", "Content-Type": "application/json; charset=utf-8" };

export function ok<T>(data: T, init: { status?: number; headers?: Record<string, string> } = {}): NextResponse {
  return NextResponse.json({ data, meta: { requestId: randomUUID(), mode: config().DATA_MODE, paymentMode: config().PAYMENT_MODE } }, { status: init.status ?? 200, headers: { ...PRIVATE_HEADERS, ...init.headers } });
}

export function fail(err: unknown): NextResponse {
  const requestId = randomUUID();
  if (isDomainError(err)) {
    return NextResponse.json({ error: { code: err.code, message: err.message, requestId, details: err.details } }, { status: err.status, headers: PRIVATE_HEADERS });
  }
  console.error(`[api ${requestId}]`, err instanceof Error ? `${err.name}: ${err.message}` : err);
  return NextResponse.json({ error: { code: "INTERNAL", message: "Something went wrong on our side. Please try again.", requestId } }, { status: 500, headers: PRIVATE_HEADERS });
}

type Handler<P> = (req: NextRequest, ctx: { params: Promise<P> }) => Promise<NextResponse>;

export function route<P = Record<string, never>>(fn: Handler<P>): Handler<P> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      return fail(err);
    }
  };
}

export async function requireApiUser(): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) throw new DomainError("UNAUTHENTICATED", "Sign in to continue.");
  return user;
}

export function requireIdempotencyKey(req: NextRequest): string {
  const key = req.headers.get("idempotency-key");
  if (!key || !/^[A-Za-z0-9_-]{8,128}$/.test(key)) throw new DomainError("VALIDATION_ERROR", "An Idempotency-Key header (8–128 URL-safe characters) is required.");
  return key;
}

export async function readJson(req: NextRequest, maxBytes = 64 * 1024): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new DomainError("VALIDATION_ERROR", "Request body too large.");
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new DomainError("VALIDATION_ERROR", "Request body must be valid JSON.");
  }
}

/** Cookie-based mutations must come from our own origin (CSRF). */
export function assertSameOrigin(req: NextRequest): void {
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser clients (tests, curl) carry no Origin; they also carry no ambient cookies
  if (origin !== new URL(config().APP_URL).origin) throw new DomainError("FORBIDDEN", "Cross-origin request refused.");
}

export function clientIp(req: NextRequest): string {
  return (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "unknown").trim();
}
