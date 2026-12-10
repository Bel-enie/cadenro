import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { resolveCaseAction } from "@/app/admin/actions";
import { RefundDecision } from "@/components/admin/refund-forms";
import { Flash } from "@/components/flash";
import { OrderDetail } from "@/components/orders/order-detail";
import { Badge, Button, Card, Notice, textareaClass, TimeWAT } from "@/components/ui";
import { requireContext } from "@/lib/session";
import { getOrderForVendor } from "@/modules/orders";
import { getCase, listRefundCasesForOrder } from "@/modules/support";

export const metadata: Metadata = { title: "Case" };

export default async function CasePage({ params, searchParams }: { params: Promise<{ caseId: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { caseId } = await params;
  const sp = await searchParams;
  const ctx = await requireContext(`/admin/cases/${caseId}`);
  const c = await getCase(ctx.user.id, caseId);
  if (!c) notFound();
  const [order, refunds] = await Promise.all([c.orderId && c.vendorId ? getOrderForVendor(c.vendorId, c.orderId) : null, c.orderId ? listRefundCasesForOrder(ctx.user.id, c.orderId) : []]);
  const isAdmin = ctx.platformRoles.includes("ADMIN");
  return (
    <div>
      <Link href="/admin/cases" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Case queue
      </Link>
      <Flash ok={sp.ok} error={sp.error} />
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">
              Case · opened <TimeWAT iso={c.createdAt} withDate />
            </p>
            <h1 className="text-2xl font-semibold tracking-tight">{c.type.replace(/_/g, " ").toLowerCase()}</h1>
            <p className="mt-1 text-sm text-muted">
              {c.vendorName ?? "No vendor"} {c.publicReference ? `· order ${c.publicReference}` : ""}
            </p>
          </div>
          <div className="flex gap-2">
            <Badge tone={c.severity === "HIGH" ? "danger" : c.severity === "MEDIUM" ? "warning" : "neutral"}>{c.severity.toLowerCase()}</Badge>
            <Badge tone={c.state === "RESOLVED" ? "success" : "warning"}>{c.state.toLowerCase()}</Badge>
          </div>
        </div>
        <p className="mt-3">{c.summary}</p>
        {c.state === "RESOLVED" ? (
          <Notice tone="success" className="mt-4" title={`Resolved ${c.resolvedAt ? new Date(c.resolvedAt).toLocaleString("en-GB", { timeZone: "Africa/Lagos" }) : ""}`}>
            {c.resolution}
          </Notice>
        ) : (
          <form action={resolveCaseAction} className="mt-4 space-y-2">
            <input type="hidden" name="caseId" value={c.id} />
            <input type="hidden" name="version" value={c.version} />
            <label htmlFor="resolution" className="text-sm font-medium">
              Resolution (sent to the student as a notification)
            </label>
            <textarea id="resolution" name="resolution" required minLength={5} maxLength={1000} rows={3} className={textareaClass} placeholder={c.type === "PAID_UNALLOCATED" ? "e.g. Agreed with the student to collect in the 13:00 window instead; vendor confirmed capacity." : "What was done and why"} />
            {c.type === "PAID_UNALLOCATED" && <p className="text-xs text-muted">Resolving this case marks the order&apos;s capacity state as resolved. Any refund still needs its own evidence-backed record below.</p>}
            <Button type="submit">Resolve case</Button>
          </form>
        )}
      </Card>

      {refunds.length > 0 && (
        <section className="mt-6 space-y-3" aria-label="Refund decisions">
          <h2 className="font-semibold">Refund request</h2>
          {refunds.map((r) => (
            <RefundDecision key={r.id} r={r} back={`/admin/cases/${c.id}`} isAdmin={isAdmin} />
          ))}
        </section>
      )}

      {order && (
        <section className="mt-6" aria-label="Order">
          <h2 className="mb-3 font-semibold">Linked order</h2>
          <OrderDetail order={order} viewer="vendor" />
        </section>
      )}
    </div>
  );
}
