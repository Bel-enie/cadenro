import { confirmRefundAction, rejectRefundAction } from "@/app/admin/actions";
import { Badge, Button, Field, inputClass, Money } from "@/components/ui";
import type { RefundCaseDto } from "@/modules/support";

/** Evidence-backed refund decision forms. A request is never a refund until confirmed here with provider evidence. */
export function RefundDecision({ r, back, isAdmin }: { r: RefundCaseDto; back: string; isAdmin: boolean }) {
  const open = r.state === "REQUESTED" || r.state === "APPROVED" || r.state === "PENDING";
  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-xs text-muted">{r.publicReference}</p>
          <p className="text-sm">
            Requested <Money kobo={r.requestedAmountKobo} /> · {r.reason}
          </p>
        </div>
        <Badge tone={r.state === "CONFIRMED" ? "success" : r.state === "REJECTED" ? "neutral" : "warning"}>{r.state.toLowerCase()}</Badge>
      </div>
      {r.state === "CONFIRMED" && (
        <p className="mt-2 text-xs text-muted">
          Confirmed <Money kobo={r.approvedAmountKobo ?? "0"} /> · provider ref {r.providerRef} · evidence {r.evidenceRef}
        </p>
      )}
      {open && isAdmin && (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <form action={confirmRefundAction} className="space-y-2 rounded-control border border-success/30 bg-success-bg/40 p-3">
            <input type="hidden" name="refundCaseId" value={r.id} />
            <input type="hidden" name="back" value={back} />
            <p className="text-sm font-medium">Record confirmed refund</p>
            <Field label="Amount refunded (₦)" htmlFor={`amt-${r.id}`}>
              <input id={`amt-${r.id}`} name="amountNaira" required inputMode="decimal" pattern="^\d+(\.\d{1,2})?$" defaultValue={(Number(r.requestedAmountKobo) / 100).toString()} className={inputClass} />
            </Field>
            <Field label="Provider refund reference" htmlFor={`pref-${r.id}`}>
              <input id={`pref-${r.id}`} name="providerRef" required minLength={3} className={inputClass} />
            </Field>
            <Field label="Evidence reference" htmlFor={`ev-${r.id}`} hint="Where the proof lives (statement line, ticket, file id)">
              <input id={`ev-${r.id}`} name="evidenceRef" required minLength={3} className={inputClass} />
            </Field>
            <Button type="submit" size="sm">
              Record refund
            </Button>
          </form>
          <form action={rejectRefundAction} className="space-y-2 rounded-control border border-border p-3">
            <input type="hidden" name="refundCaseId" value={r.id} />
            <input type="hidden" name="back" value={back} />
            <p className="text-sm font-medium">Reject request</p>
            <Field label="Reason" htmlFor={`rej-${r.id}`}>
              <input id={`rej-${r.id}`} name="reason" required minLength={3} className={inputClass} />
            </Field>
            <Button type="submit" size="sm" variant="secondary">
              Reject
            </Button>
          </form>
        </div>
      )}
      {open && !isAdmin && <p className="mt-2 text-xs text-muted">Only administrators record or reject refunds.</p>}
    </div>
  );
}
