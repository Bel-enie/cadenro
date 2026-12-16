"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  authenticate,
  createSession,
  latestPaidVendorId,
  rateLimit,
  registerUser,
  revokeSession,
} from "@/lib/auth";
import { isDomainError } from "@/lib/errors";
import { safeNextPath } from "@/lib/redirects";
import { rememberVendor } from "@/lib/vendor-context";
import {
  clearSessionCookie,
  currentContext,
  currentUser,
  homeFor,
  setSessionCookie,
} from "@/lib/session";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth";

export interface AuthState {
  error?: string;
  fieldErrors?: Record<string, string>;
  email?: string;
  displayName?: string;
}

async function ipBucket(prefix: string): Promise<string> {
  const h = await headers();
  const ip = (
    h.get("x-forwarded-for")?.split(",")[0] ??
    h.get("x-real-ip") ??
    "local"
  ).trim();
  return `${prefix}:${ip}`;
}

const signInSchema = z.object({
  email: z.email("Enter a valid email address.").max(200),
  password: z.string().min(1, "Enter your password.").max(200),
  next: z.string().optional(),
});

export async function signInAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues)
      fieldErrors[String(i.path[0])] = i.message;
    return { fieldErrors, email: String(formData.get("email") ?? "") };
  }
  const { email, password, next } = parsed.data;
  try {
    await rateLimit(await ipBucket("login-ip"), 30, 600);
    await rateLimit(`login:${email.toLowerCase()}`, 10, 600);
  } catch (err) {
    return {
      error: isDomainError(err)
        ? "Too many sign-in attempts. Wait a few minutes and try again."
        : "Sign-in is temporarily unavailable.",
      email,
    };
  }
  const userId = await authenticate(email, password);
  if (!userId) return { error: "That email and password do not match.", email };
  const session = await createSession(userId);
  await setSessionCookie(session.token, session.expiresAt);
  const ctx = await currentContext();
  if (ctx && ctx.memberships.length > 1) {
    // Several kitchens (the sample staff accounts have every sample kitchen): open the one that was paid most
    // recently, and keep it until the person switches, so it does not change under them mid-session.
    const latest = await latestPaidVendorId(ctx.memberships.map((m) => m.vendorId));
    if (latest) await rememberVendor(latest);
  }
  redirect(safeNextPath(next, ctx ? homeFor(ctx) : "/app"));
}

const signUpSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Enter your name (at least 2 characters).")
    .max(80),
  email: z.email("Enter a valid email address.").max(200),
  password: z.string().min(10, "Use at least 10 characters.").max(200),
  confirmPassword: z.string().max(200),
  acceptTerms: z.literal(
    "on",
    "Accept the pilot terms and privacy policy to continue.",
  ),
  next: z.string().optional(),
});

export async function signUpAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const raw = {
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword") ?? "",
    acceptTerms: formData.get("acceptTerms"),
    next: formData.get("next") ?? undefined,
  };
  const parsed = signUpSchema.safeParse(raw);
  const fieldErrors: Record<string, string> = {};
  if (!parsed.success)
    for (const i of parsed.error.issues)
      fieldErrors[String(i.path[0])] ??= i.message;
  if (
    !fieldErrors.password &&
    !fieldErrors.confirmPassword &&
    raw.password !== raw.confirmPassword
  )
    fieldErrors.confirmPassword = "The passwords do not match.";
  if (!parsed.success || Object.keys(fieldErrors).length > 0) {
    return {
      fieldErrors,
      email: String(raw.email ?? ""),
      displayName: String(raw.displayName ?? ""),
    };
  }
  const { displayName, email, password, next } = parsed.data;
  try {
    await rateLimit(await ipBucket("signup-ip"), 10, 3600);
  } catch {
    return {
      error: "Too many accounts created from this network. Try again later.",
      email,
      displayName,
    };
  }
  let userId: string;
  try {
    userId = await registerUser({ email, password, displayName });
  } catch (err) {
    if (isDomainError(err)) return { error: err.message, email, displayName };
    throw err;
  }
  const session = await createSession(userId);
  await setSessionCookie(session.token, session.expiresAt);
  redirect(safeNextPath(next, "/app"));
}

export async function signOutAction(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const user = await currentUser();
  if (token && user) await revokeSession(token);
  await clearSessionCookie();
  redirect("/");
}
