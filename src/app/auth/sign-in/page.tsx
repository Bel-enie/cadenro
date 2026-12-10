import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/auth/auth-forms";
import { Card, DemoLabel } from "@/components/ui";
import { config } from "@/lib/config";
import { safeNextPath } from "@/lib/redirects";
import { currentContext, homeFor } from "@/lib/session";
import { DEMO_ACCOUNTS } from "@/modules/demo/seed";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; as?: string }> }) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next, "/app");
  const ctx = await currentContext();
  if (ctx) redirect(safeNextPath(sp.next, homeFor(ctx)));
  const demo = config().DATA_MODE === "demo";
  const prefill = demo && sp.as && sp.as in DEMO_ACCOUNTS ? DEMO_ACCOUNTS[sp.as as keyof typeof DEMO_ACCOUNTS].email : undefined;
  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-1 text-sm text-muted">Reserve meals, pay, and collect with a pickup code.</p>
      <div className="mt-6">
        <SignInForm next={next} prefill={prefill} />
      </div>
      {demo && (
        <details className="mt-6 rounded-control border border-warning/30 bg-warning-bg p-3 text-sm">
          <summary className="cursor-pointer font-medium text-warning">
            Try it with a sample account <DemoLabel>Sample mode</DemoLabel>
          </summary>
          <p className="mt-2 text-muted">Sample accounts let you explore as a student, a kitchen or support. They exist only in sample mode, where no real orders or payments happen, which is why the passwords can be shown.</p>
          <ul className="mt-2 space-y-1 font-mono text-xs">
            {(Object.entries(DEMO_ACCOUNTS) as Array<[string, { email: string; password: string; name: string }]>).map(([k, a]) => (
              <li key={k}>
                <span className="text-muted">{k}:</span> {a.email} / {a.password}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}
