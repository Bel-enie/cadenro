import type { Metadata } from "next";
import Link from "next/link";
import { Badge, EmptyState, PageHeader, Table, tdClass, thClass, TimeWAT } from "@/components/ui";
import { requireContext } from "@/lib/session";
import { listCases } from "@/modules/support";

export const metadata: Metadata = { title: "Case queue" };

export default async function CasesPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireContext("/admin/cases");
  const state = sp.state === "resolved" ? "resolved" : sp.state === "all" ? "all" : "open";
  const cases = await listCases(ctx.user.id, { state });
  return (
    <div>
      <PageHeader title="Case queue" lead="Every anomaly the system refuses to resolve on its own: paid-but-unallocated, amount mismatches, duplicates, unconfirmed merchants, fulfilment exceptions, no-shows and cancellation requests." />
      <div className="mb-4 flex gap-2" role="tablist">
        {(["open", "resolved", "all"] as const).map((k) => (
          <Link key={k} role="tab" aria-selected={state === k} href={`/admin/cases?state=${k}`} className={`rounded-full px-3 py-1.5 text-sm ${state === k ? "bg-primary text-white" : "border border-border bg-surface hover:bg-surface-2"}`}>
            {k[0]!.toUpperCase() + k.slice(1)}
          </Link>
        ))}
      </div>
      {cases.length === 0 ? (
        <EmptyState title="No cases" body={state === "open" ? "Nothing needs attention right now." : "No cases in this view."} />
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={thClass}>Opened</th>
              <th className={thClass}>Type</th>
              <th className={thClass}>Severity</th>
              <th className={thClass}>Vendor</th>
              <th className={thClass}>Order</th>
              <th className={thClass}>Summary</th>
              <th className={thClass}>State</th>
            </tr>
          </thead>
          <tbody>
            {cases.map((c) => (
              <tr key={c.id}>
                <td className={tdClass}>
                  <TimeWAT iso={c.createdAt} withDate />
                </td>
                <td className={tdClass}>
                  <Link href={`/admin/cases/${c.id}`} className="font-medium hover:underline">
                    {c.type.replace(/_/g, " ").toLowerCase()}
                  </Link>
                </td>
                <td className={tdClass}>
                  <Badge tone={c.severity === "HIGH" ? "danger" : c.severity === "MEDIUM" ? "warning" : "neutral"}>{c.severity.toLowerCase()}</Badge>
                </td>
                <td className={tdClass}>{c.vendorName ?? "—"}</td>
                <td className={`${tdClass} font-mono text-xs`}>{c.publicReference ?? "—"}</td>
                <td className={`${tdClass} max-w-md`}>{c.summary}</td>
                <td className={tdClass}>
                  <Badge tone={c.state === "RESOLVED" ? "success" : "warning"}>{c.state.toLowerCase()}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
