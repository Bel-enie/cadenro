import type { Metadata } from "next";
import Link from "next/link";
import { FeedbackForm } from "@/components/feedback/feedback-form";
import { config } from "@/lib/config";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Give feedback",
  description: "Tried Cadenro? Tell the team what works and what doesn't. About three minutes, no account needed.",
  alternates: { canonical: "/feedback" },
};

export const dynamic = "force-dynamic";

export default async function FeedbackPage() {
  const user = await currentUser();
  const mode = config().PAYMENT_MODE;
  const charge = mode === "mock" ? ". Payments are simulated, so you won't be charged." : mode === "novac_sandbox" ? ". Payments run in Novac test mode, so you won't be charged." : ".";
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-12">
      <p className="text-xs font-semibold uppercase tracking-wide text-primary">Your feedback</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Tell us what you think of Cadenro</h1>
      <p className="mt-3 text-muted">
        It takes about three minutes and you don&apos;t need an account. Please be honest: we want to know what works and what doesn&apos;t.
      </p>
      <p className="mt-3 text-sm text-muted">
        Haven&apos;t tried it yet?{" "}
        <Link href="/marketplace" className="font-medium text-primary underline-offset-4 hover:underline">
          Reserve a meal first
        </Link>
        {charge}
      </p>
      {user && (
        <p className="mt-3 text-sm text-muted">
          You&apos;re signed in, so this response will be linked to your account and we can see you used the app. Your name and email are never published.
        </p>
      )}
      <div className="mt-8">
        <FeedbackForm />
      </div>
      <p className="mt-6 text-xs text-muted">
        How we handle your answers is on the{" "}
        <Link href="/privacy" className="underline">
          privacy page
        </Link>
        .
      </p>
    </div>
  );
}
