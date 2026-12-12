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

/** False until this server instance has answered its first API request (a cold start). */
let instanceWarm = false;

/**
 * Wraps a handler: maps errors to the envelope and adds a Server-Timing header (handler time, plus `cold` on an
 * instance's first request) so slow answers can be split into network, cold start and server work. No data in it.
 */
export function route<P = Record<string, never>>(fn: Handler<P>): Handler<P> {
  return async (req, ctx) => {
    const started = performance.now();
    const cold = !instanceWarm;
    instanceWarm = true;
    let res: NextResponse;
    try {
      res = await fn(req, ctx);
    } catch (err) {
      res = fail(err);
    }
    try {
      res.headers.set("Server-Timing", `app;dur=${(performance.now() - started).toFixed(1)}${cold ? ', cold;desc="first request on this instance"' : ""}`);
    } catch {
      // A response with immutable headers simply goes without the timing.
    }
    return res;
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

/**
 * Cookie-based mutations must come from our own origin (CSRF).
 *
 * "Our own" is the configured `APP_URL` or the host this request was addressed to. The second
 * rule exists because a deployment answers on more than one hostname (Vercel's automatic
 * `<project>-<hash>.vercel.app` next to the project domain, or a second domain): comparing only
 * against `APP_URL` turned every browser mutation on the other hostname into a 403. A cross-site
 * page cannot make the browser send an Origin equal to the host it is calling, so matching the
 * request host is as strict as the `APP_URL` match and only widens it to hostnames that already
 * serve this app. Scheme must match too, so an http Origin cannot act on an https host.
 */
export function assertSameOrigin(req: NextRequest): void {
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser clients (tests, curl) carry no Origin; they also carry no ambient cookies
  if (origin === new URL(config().APP_URL).origin) return;
  const requestHost = firstValue(req.headers.get("x-forwarded-host") ?? req.headers.get("host")).toLowerCase();
  const requestProto = firstValue(req.headers.get("x-forwarded-proto")) || req.nextUrl.protocol.replace(/:$/, "");
  let originUrl: URL | null = null;
  try {
    originUrl = new URL(origin);
  } catch {
    originUrl = null; // "null" or malformed Origins are refused below
  }
  if (originUrl && requestHost && originUrl.host.toLowerCase() === requestHost && originUrl.protocol === `${requestProto}:`) return;
  throw new DomainError("FORBIDDEN", "Cross-origin request refused.");
}

function firstValue(header: string | null): string {
  return (header ?? "").split(",")[0]?.trim() ?? "";
}

export function clientIp(req: NextRequest): string {
  return (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "unknown").trim();
}
