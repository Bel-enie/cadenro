import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth/auth-frame";
import { SignInForm, type SampleAccount } from "@/components/auth/auth-forms";
import { config, googleSignInEnabled } from "@/lib/config";
import { GOOGLE_FAILURE_MESSAGES, isGoogleFailure } from "@/lib/google-oauth";
import { safeNextPath } from "@/lib/redirects";
import { currentContext, homeFor } from "@/lib/session";
import { DEMO_ACCOUNTS } from "@/modules/demo/seed";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; as?: string; google?: string }>;
}) {
  const sp = await searchParams;
  // Only carry a return path when one was asked for; otherwise the action sends each account to its own
  // home (kitchen accounts to the vendor workspace, support to admin, everyone else to the student app).
  const next = safeNextPath(sp.next, "");
  const ctx = await currentContext();
  if (ctx) redirect(safeNextPath(sp.next, homeFor(ctx)));
  const demo = config().DATA_MODE === "demo";
  const prefill =
    demo && sp.as && sp.as in DEMO_ACCOUNTS
      ? DEMO_ACCOUNTS[sp.as as keyof typeof DEMO_ACCOUNTS].email
      : undefined;
  const samples: SampleAccount[] | undefined = demo
    ? (
        Object.entries(DEMO_ACCOUNTS) as Array<
          [string, { email: string; password: string }]
        >
      ).map(([key, a]) => ({ key, email: a.email, password: a.password }))
    : undefined;
  const google = {
    enabled: googleSignInEnabled(),
    href: `/api/v1/auth/google/start?intent=sign-in${next ? `&next=${encodeURIComponent(next)}` : ""}`,
  };
  const notice = isGoogleFailure(sp.google)
    ? GOOGLE_FAILURE_MESSAGES[sp.google]
    : undefined;
  const signUpHref = next
    ? `/auth/sign-up?next=${encodeURIComponent(next)}`
    : "/auth/sign-up";
  return (
    <AuthFrame
      title="Welcome back"
      lead="Sign in to order, pay and collect with your pickup code. Kitchen teams land in their workspace."
      switchPrompt="New to Cadenro?"
      switchLabel="Create account"
      switchHref={signUpHref}
      footer={
        <>
          By signing in, you agree to our{" "}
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
      <SignInForm
        next={next}
        prefill={prefill}
        samples={samples}
        google={google}
        notice={notice}
      />
    </AuthFrame>
  );
}
