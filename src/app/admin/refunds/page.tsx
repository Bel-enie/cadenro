import type { Metadata } from "next";
import { RefundDecision } from "@/components/admin/refund-forms";
import { Flash } from "@/components/flash";
import { EmptyState, PageHeader } from "@/components/ui";
import { requireContext } from "@/lib/session";
import { listRefundCasesForAdmin } from "@/modules/support";

export const metadata: Metadata = { title: "Refunds" };

export default async function RefundsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireContext("/admin/refunds");
  const refunds = await listRefundCasesForAdmin(ctx.user.id);
  const isAdmin = ctx.platformRoles.includes("ADMIN");
  return (
    <div>
      <PageHeader title="Refunds" lead="No automated payouts or refunds exist in this build. A refund is executed with the provider outside the system and then recorded here with its reference and evidence; only then does the ledger and the student's order reflect it." />
      <Flash ok={sp.ok} error={sp.error} />
      {refunds.length === 0 ? <EmptyState title="No refund requests" body="Students can request cancellation of paid orders before preparation starts; requests appear here." /> : <div className="space-y-3">{refunds.map((r) => <RefundDecision key={r.id} r={r} back="/admin/refunds" isAdmin={isAdmin} />)}</div>}
    </div>
  );
}
