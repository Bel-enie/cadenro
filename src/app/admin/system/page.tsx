import type { Metadata } from "next";
import { resetDemoAction, runJobsAction } from "@/app/admin/actions";
import { Flash } from "@/components/flash";
import { Button, Card, DemoLabel, inputClass, Notice, PageHeader } from "@/components/ui";
import { config, googleConfigProblem } from "@/lib/config";
import { googleRedirectUri } from "@/lib/google-oauth";
import { isSampleEnvironment } from "@/modules/demo/seed";
import { requireContext } from "@/lib/session";

export const metadata: Metadata = { title: "Jobs & demo data" };

export default async function SystemPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireContext("/admin/system");
  const c = config();
  const isAdmin = ctx.platformRoles.includes("ADMIN");
  const demo = isSampleEnvironment(c);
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
            <dt className="text-muted">Payments</dt>
            <dd>{c.PAYMENT_MODE === "mock" ? "simulated provider (sample mode, no money)" : c.PAYMENT_MODE === "novac_sandbox" ? "Novac test environment (test cards, no real money)" : "Novac live"}</dd>
            {c.PAYMENT_MODE !== "mock" && (
              <>
                <dt className="text-muted">Novac keys</dt>
                <dd>
                  {c.NOVAC_PUBLIC_KEY?.startsWith("nc_testpk_") ? "test" : "live"} public and secret keys set (values never shown)
                </dd>
                <dt className="text-muted">Webhook URL</dt>
                <dd className="break-all font-mono text-xs">{c.APP_URL}/api/v1/webhooks/novac</dd>
                <dt className="text-muted">Webhook sources</dt>
                <dd className="font-mono text-xs">{c.NOVAC_WEBHOOK_ALLOWED_IPS}</dd>
              </>
            )}
            <dt className="text-muted">Hold TTL</dt>
            <dd>{c.HOLD_TTL_SECONDS} s</dd>
            <dt className="text-muted">Platform fee</dt>
            <dd>{c.PLATFORM_FEE_KOBO} kobo</dd>
            <dt className="text-muted">Forecast / AI</dt>
            <dd>
              {c.ENABLE_FORECAST ? "forecast on" : "forecast off"} / {c.ENABLE_AI ? "AI on" : "AI off"}
            </dd>
            <dt className="text-muted">Google sign-in</dt>
            <dd>{googleConfigProblem(c) ? `off: ${googleConfigProblem(c)}` : "on"}</dd>
            <dt className="text-muted">Google redirect URI</dt>
            <dd className="break-all font-mono text-xs">{googleRedirectUri(c.APP_URL)}</dd>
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
              <p className="mt-1 text-sm text-muted">Truncates every table and re-seeds the fictional vendors, accounts, service days and the 24-portion planner fixture. Only available with DATA_MODE=demo and a non-live payment mode; the seed refuses pilot environments, and sample orders are always settled through the mock provider, never a real one.</p>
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
              Not available: this environment is not in demo data mode, or payments are live.
            </Notice>
          )}
        </Card>
      </div>
    </div>
  );
}
