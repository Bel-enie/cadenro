import type { Metadata } from "next";
import { resetDemoAction, runJobsAction } from "@/app/admin/actions";
import { Flash } from "@/components/flash";
import { Button, Card, DemoLabel, inputClass, Notice, PageHeader } from "@/components/ui";
import { config, NOVAC_ADAPTER_IMPLEMENTED } from "@/lib/config";
import { requireContext } from "@/lib/session";

export const metadata: Metadata = { title: "Jobs & demo data" };

export default async function SystemPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireContext("/admin/system");
  const c = config();
  const isAdmin = ctx.platformRoles.includes("ADMIN");
  const demo = c.DATA_MODE === "demo" && c.PAYMENT_MODE === "mock";
  return (
    <div>
      <PageHeader title="Jobs & demo data" />
      <Flash ok={sp.ok} error={sp.error} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-semibold">Operating mode</h2>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted">Data mode</dt>
            <dd>{c.DATA_MODE}</dd>
            <dt className="text-muted">Payment mode</dt>
            <dd>{c.PAYMENT_MODE}</dd>
            <dt className="text-muted">Novac adapter</dt>
            <dd>{NOVAC_ADAPTER_IMPLEMENTED ? "implemented" : "not implemented (BLOCKED: official contract unverified; see docs/novac-contract.md)"}</dd>
            <dt className="text-muted">Hold TTL</dt>
            <dd>{c.HOLD_TTL_SECONDS} s</dd>
            <dt className="text-muted">Platform fee</dt>
            <dd>{c.PLATFORM_FEE_KOBO} kobo</dd>
            <dt className="text-muted">Forecast / AI</dt>
            <dd>
              {c.ENABLE_FORECAST ? "forecast on" : "forecast off"} / {c.ENABLE_AI ? "AI on" : "AI off"}
            </dd>
          </dl>
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold">Background jobs</h2>
          <p className="mt-1 text-sm text-muted">Expires due holds, polls pending payment attempts with backoff, dispatches the notification outbox and flags no-shows. Idempotent; safe to run any time.</p>
          <form action={runJobsAction} className="mt-3">
            <Button type="submit" variant="secondary">
              Run jobs now
            </Button>
          </form>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 font-semibold">
            Demo data reset <DemoLabel />
          </h2>
          {demo ? (
            <>
              <p className="mt-1 text-sm text-muted">Truncates every table and re-seeds the fictional vendors, accounts, service days and the 24-portion planner fixture. Only available with DATA_MODE=demo and PAYMENT_MODE=mock; the seed refuses pilot environments.</p>
              {isAdmin ? (
                <form action={resetDemoAction} className="mt-3 flex flex-wrap items-center gap-2">
                  <input name="confirm" placeholder="Type RESET" aria-label="Type RESET to confirm" required className={`${inputClass} h-10 w-40 font-mono`} />
                  <Button type="submit" variant="danger">
                    Reset demo data
                  </Button>
                  <span className="text-xs text-muted">Signs everyone out (sessions are truncated too).</span>
                </form>
              ) : (
                <p className="mt-3 text-sm text-muted">Admin role required.</p>
              )}
            </>
          ) : (
            <Notice tone="info" className="mt-3">
              Not available: this environment is not in demo mode with mock payments.
            </Notice>
          )}
        </Card>
      </div>
    </div>
  );
}
