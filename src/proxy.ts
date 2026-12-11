import { NextResponse, type NextRequest } from "next/server";

/**
 * Canonical-host redirect for hosted deployments.
 *
 * A Vercel production deployment answers on several hostnames at once: the project domain, the
 * automatic `<project>-<hash>.vercel.app` hostname and the team-scoped one. Session cookies and
 * the payment return URL are bound to a single host (`APP_URL`), so a visitor who starts on one
 * of the others would come back from checkout signed out. Sending the other `.vercel.app`
 * hostnames to the canonical one up front avoids that. It is a convenience, not the security
 * boundary: `assertSameOrigin` in `lib/api.ts` accepts whichever hostname a request came in on,
 * and every record is ownership-checked in the modules.
 *
 * Only production deployments on Vercel are affected. Previews, local development, and API or
 * framework paths (crons, webhooks and health checks may be addressed to any hostname) are left
 * alone. The canonical URL is `APP_URL` when set, else the platform's production hostname, the
 * same rule `withPlatformDefaults` applies; it is recomputed per request because the work is a
 * string comparison and keeping it uncached keeps the function testable.
 */
export function proxy(req: NextRequest): NextResponse {
  const canonical = canonicalUrl(process.env);
  const host = (req.headers.get("x-forwarded-host") ?? req.nextUrl.host).split(",")[0]?.trim().toLowerCase() ?? "";
  if (canonical && host && host !== canonical.host && host.endsWith(".vercel.app")) {
    return NextResponse.redirect(new URL(req.nextUrl.pathname + req.nextUrl.search, canonical), 308);
  }
  return passThrough(req);
}

/** Request header carrying the requested path, so a layout's sign-in redirect can return the visitor to the page they asked for. */
export const REQUEST_PATH_HEADER = "x-cadenro-path";

function passThrough(req: NextRequest): NextResponse {
  const headers = new Headers(req.headers);
  headers.set(REQUEST_PATH_HEADER, req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export function canonicalUrl(env: Record<string, string | undefined>): URL | null {
  if (!env.VERCEL || env.VERCEL_ENV !== "production") return null;
  const raw = env.APP_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  if (!raw) return null;
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|favicon.ico).*)"],
};
