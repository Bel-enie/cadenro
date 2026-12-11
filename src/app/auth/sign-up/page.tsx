import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth/auth-frame";
import { SignUpForm } from "@/components/auth/auth-forms";
import { googleSignInEnabled } from "@/lib/config";
import { GOOGLE_FAILURE_MESSAGES, isGoogleFailure } from "@/lib/google-oauth";
import { safeNextPath } from "@/lib/redirects";
import { currentContext, homeFor } from "@/lib/session";

export const metadata: Metadata = { title: "Create account" };

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; google?: string; email?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await currentContext();
  if (ctx) redirect(safeNextPath(sp.next, homeFor(ctx)));
  const next = safeNextPath(sp.next, "");
  const google = {
    enabled: googleSignInEnabled(),
    href: `/api/v1/auth/google/start?intent=sign-up${next ? `&next=${encodeURIComponent(next)}` : ""}`,
  };
  // Only a plausible address is carried into the form; anything else is ignored rather than echoed back.
  const prefillEmail =
    typeof sp.email === "string" &&
    sp.email.length <= 254 &&
    /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(sp.email)
      ? sp.email
      : undefined;
  const notice = isGoogleFailure(sp.google)
    ? GOOGLE_FAILURE_MESSAGES[sp.google]
    : undefined;
  return (
    <AuthFrame
      title="Create your account"
      lead="Order from campus kitchens, pick a pickup time and skip the queue."
      switchPrompt="Already have an account?"
      switchLabel="Sign in"
      switchHref={
        next
          ? `/auth/sign-in?next=${encodeURIComponent(next)}`
          : "/auth/sign-in"
      }
      footer={
        <>
          By creating an account, you agree to our{" "}
          <a
            href="/terms"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Pilot terms
          </a>{" "}
          and{" "}
          <a
            href="/privacy"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Privacy policy
          </a>
          .
        </>
      }
    >
      <SignUpForm
        next={next || "/app"}
        google={google}
        notice={notice}
        prefillEmail={prefillEmail}
      />
    </AuthFrame>
  );
}
