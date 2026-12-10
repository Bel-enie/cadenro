import type { Metadata } from "next";
import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { PageHeader, Stat, TimeWAT } from "@/components/ui";
import { requirePlatformRole } from "@/lib/auth";
import { requireContext } from "@/lib/session";
import { systemHealth } from "@/modules/analytics";

export const metadata: Metadata = { title: "Admin health" };

export default async function AdminHome() {
  const ctx = await requireContext("/admin");
  await requirePlatformRole(ctx.user.id);
  const h = await systemHealth();
  return (
    <div>
      <PageHeader title="System health" lead={<>Live counters from the database. As of <TimeWAT iso={h.asOf} withDate />. Refreshes every 30 seconds.</>} />
      <AutoRefresh seconds={30} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Pending payment attempts" value={h.pendingAttempts.count} hint={h.pendingAttempts.oldestMinutes !== null ? `Oldest ${Math.round(h.pendingAttempts.oldestMinutes)} min` : "None waiting"} tone={h.pendingAttempts.oldestMinutes && h.pendingAttempts.oldestMinutes > 60 ? "warning" : undefined} />
        <Stat label="Quarantined attempts" value={h.quarantined} tone={h.quarantined ? "warning" : undefined} hint="Merchant unconfirmed or duplicate provider reference" />
        <Stat label="Open cases" value={h.openCases} tone={h.openCases ? "warning" : undefined} hint={<Link href="/admin/cases" className="underline">Open the queue</Link>} />
        <Stat label="Paid but unallocated orders" value={h.paidUnallocated} tone={h.paidUnallocated ? "danger" : undefined} hint="Must each have a case" />
        <Stat label="Expired holds awaiting cleanup" value={h.expiredHoldsAwaitingCleanup} hint="Released by the job runner; also lazily on conflict" />
        <Stat label="Outbox pending / dead" value={`${h.outbox.pending} / ${h.outbox.dead}`} tone={h.outbox.dead ? "danger" : undefined} hint={h.outbox.oldestPendingMinutes !== null ? `Oldest pending ${Math.round(h.outbox.oldestPendingMinutes)} min` : "Queue empty"} />
        <Stat label="Ready, uncollected past grace" value={h.readyUncollectedPastGrace} tone={h.readyUncollectedPastGrace ? "warning" : undefined} hint="Flagged as no-shows by the job runner" />
        <Stat label="Counter mismatches" value={h.counterMismatches} tone={h.counterMismatches ? "danger" : "success"} hint="Held units vs live reservations; must be 0" />
      </div>
      <p className="mt-6 text-sm text-muted">
        Background jobs run every 15 s in development and via the authenticated jobs endpoint in production. You can trigger a run manually under{" "}
        <Link href="/admin/system" className="underline">
          Jobs &amp; demo data
        </Link>
        .
      </p>
    </div>
  );
}
