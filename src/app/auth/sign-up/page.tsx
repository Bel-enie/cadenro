import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/auth/auth-forms";
import { Card } from "@/components/ui";
import { safeNextPath } from "@/lib/redirects";
import { currentContext, homeFor } from "@/lib/session";

export const metadata: Metadata = { title: "Create account" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  const ctx = await currentContext();
  if (ctx) redirect(safeNextPath(sp.next, homeFor(ctx)));
  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-1 text-sm text-muted">One account works for ordering and, if you run a kitchen, for the vendor workspace too.</p>
      <div className="mt-6">
        <SignUpForm next={safeNextPath(sp.next, "/app")} />
      </div>
      <p className="mt-6 text-xs text-muted">We store your name, email, orders and pickup events. Pickup codes never contain personal data. See the privacy page for details.</p>
    </Card>
  );
}
