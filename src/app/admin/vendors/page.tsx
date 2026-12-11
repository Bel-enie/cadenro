import type { Metadata } from "next";
import { approveVendorAction, suspendVendorAction } from "@/app/admin/actions";
import { Flash } from "@/components/flash";
import { Badge, Button, inputClass, Notice, PageHeader, Table, tdClass, thClass, TimeWAT } from "@/components/ui";
import { config } from "@/lib/config";
import { requireContext } from "@/lib/session";
import { platformAccountRef } from "@/modules/payments";
import { listVendorsForAdmin } from "@/modules/support";

export const metadata: Metadata = { title: "Vendors" };

export default async function AdminVendorsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireContext("/admin/vendors");
  const vendors = await listVendorsForAdmin(ctx.user.id);
  const isAdmin = ctx.platformRoles.includes("ADMIN");
  const mock = config().PAYMENT_MODE === "mock";
  const platformRef = platformAccountRef();
  return (
    <div>
      <PageHeader title="Vendors" lead="Approval links a merchant payment account reference; verified payments are matched against it and anything paid to a different account is quarantined." />
      <Flash ok={sp.ok} error={sp.error} />
      {mock && <Notice tone="warning" className="mb-4">Mock payment mode: account references must start with <code className="font-mono">mock-</code> so they can never be mistaken for a real merchant account.</Notice>}
      {platformRef && (
        <Notice tone="info" className="mb-4">
          Novac checkouts settle to the platform&apos;s Novac account. Until per-kitchen split settlement is configured in Novac, every approved kitchen is bound to <code className="font-mono">{platformRef}</code>, and Cadenro pays kitchens out from its ledger.
        </Notice>
      )}
      <Table>
        <thead>
          <tr>
            <th className={thClass}>Vendor</th>
            <th className={thClass}>Owner</th>
            <th className={thClass}>Status</th>
            <th className={thClass}>Created</th>
            <th className={thClass}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {vendors.map((v) => (
            <tr key={v.id}>
              <td className={tdClass}>
                <p className="font-medium">
                  {v.name} {v.isDemo && <Badge tone="neutral">Seeded</Badge>}
                </p>
                <p className="font-mono text-xs text-muted">{v.slug}</p>
              </td>
              <td className={tdClass}>{v.ownerEmail ?? "—"}</td>
              <td className={tdClass}>
                <div className="flex flex-wrap gap-1">
                  <Badge tone={v.status === "APPROVED" ? "success" : v.status === "SUSPENDED" ? "danger" : "warning"}>{v.status.toLowerCase()}</Badge>
                  {v.published && <Badge tone="info">published</Badge>}
                  {v.hasPaymentAccount ? <Badge>account linked</Badge> : <Badge tone="warning">no account</Badge>}
                </div>
              </td>
              <td className={tdClass}>
                <TimeWAT iso={v.createdAt} withDate />
              </td>
              <td className={tdClass}>
                {isAdmin ? (
                  <div className="space-y-2">
                    {v.status !== "SUSPENDED" && (
                      <form action={approveVendorAction} className="flex gap-2">
                        <input type="hidden" name="vendorId" value={v.id} />
                        {platformRef ? (
                          <input name="paymentAccountRef" readOnly value={platformRef} aria-label="Payment account reference" className={`${inputClass} h-9 w-56 bg-surface-2 font-mono text-xs`} />
                        ) : (
                          <input name="paymentAccountRef" required minLength={3} placeholder={mock ? `mock-merchant-${v.slug}` : "Merchant account ref"} aria-label="Payment account reference" className={`${inputClass} h-9 w-56`} />
                        )}
                        <Button type="submit" size="sm">
                          {v.status === "APPROVED" ? "Update account" : "Approve"}
                        </Button>
                      </form>
                    )}
                    {v.status !== "SUSPENDED" && (
                      <form action={suspendVendorAction} className="flex gap-2">
                        <input type="hidden" name="vendorId" value={v.id} />
                        <input name="reason" required minLength={3} placeholder="Reason" aria-label="Suspension reason" className={`${inputClass} h-9 w-56`} />
                        <Button type="submit" size="sm" variant="danger">
                          Suspend
                        </Button>
                      </form>
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-muted">Admin only</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}
