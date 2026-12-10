import type { Metadata } from "next";
import { EmptyState, PageHeader, Table, tdClass, thClass, TimeWAT } from "@/components/ui";
import { requireContext } from "@/lib/session";
import { listAudit } from "@/modules/support";

export const metadata: Metadata = { title: "Audit log" };

export default async function AuditPage() {
  const ctx = await requireContext("/admin/audit");
  const rows = await listAudit(ctx.user.id, { limit: 200 });
  return (
    <div>
      <PageHeader title="Audit log" lead="Append-only record of privileged and financial actions (newest first, last 200). Rows cannot be updated or deleted at the database level." />
      {rows.length === 0 ? (
        <EmptyState title="No audit entries yet" />
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={thClass}>When</th>
              <th className={thClass}>Actor</th>
              <th className={thClass}>Action</th>
              <th className={thClass}>Object</th>
              <th className={thClass}>Metadata</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className={tdClass}>
                  <TimeWAT iso={r.recordedAt} withDate />
                </td>
                <td className={tdClass}>
                  {r.actorType.toLowerCase()}
                  {r.actorId && <span className="block font-mono text-[10px] text-muted">{r.actorId.slice(0, 8)}</span>}
                </td>
                <td className={`${tdClass} font-medium`}>{r.action}</td>
                <td className={tdClass}>
                  {r.objectType}
                  {r.objectId && <span className="block font-mono text-[10px] text-muted">{r.objectId.slice(0, 8)}</span>}
                </td>
                <td className={`${tdClass} max-w-md font-mono text-[11px] text-muted`}>{Object.keys(r.metadata).length ? JSON.stringify(r.metadata) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
