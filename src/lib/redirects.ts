/** Only same-site, path-only redirect targets are honoured (no open redirects). */
export function safeNextPath(candidate: string | null | undefined, fallback: string): string {
  if (!candidate) return fallback;
  if (!candidate.startsWith("/") || candidate.startsWith("//") || candidate.includes("\\") || /^\/[^/]*:/.test(candidate)) return fallback;
  return candidate;
}
