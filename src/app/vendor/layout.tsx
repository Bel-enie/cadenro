import { headers } from "next/headers";
import Link from "next/link";
import { VendorShell } from "@/components/vendor/vendor-shell";
import { Wordmark } from "@/components/marketing/site-nav";
import { Button, Card } from "@/components/ui";
import { requireContext } from "@/lib/session";
import { currentVendorMembership } from "@/lib/vendor-context";
import { maybeRunJobs } from "@/modules/jobs";

export const dynamic = "force-dynamic";

export default async function VendorLayout({ children }: { children: React.ReactNode }) {
  const asked = (await headers()).get("x-cadenro-path") ?? "";
  const ctx = await requireContext(asked.startsWith("/vendor") ? asked : "/vendor");
  const m = await currentVendorMembership(ctx);
  if (m) await maybeRunJobs();
  if (!m) {
    return (
      <div className="min-h-dvh bg-canvas">
        <header className="mx-auto max-w-3xl px-4 py-4">
          <Wordmark />
        </header>
        <main id="main" className="mx-auto max-w-3xl px-4 py-10">
          <Card className="p-6">
            <h1 className="text-2xl font-semibold tracking-tight">You are not on a vendor team yet</h1>
            <p className="mt-2 text-sm text-muted">The vendor workspace is for owners, managers, kitchen and pickup staff. Ask a vendor owner to add your email in their staff settings, or request onboarding for your own kitchen.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button href="/app/settings#vendor">Request vendor onboarding</Button>
              <Link href="/app" className="inline-flex h-11 items-center px-2 text-sm text-muted hover:text-ink">
                Back to the student app
              </Link>
            </div>
          </Card>
        </main>
      </div>
    );
  }
  return (
    <VendorShell ctx={ctx} membership={m}>
      {children}
    </VendorShell>
  );
}
