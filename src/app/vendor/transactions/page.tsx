import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { Badge, Card, EmptyState, Money, PageHeader, Stat, Table, tdClass, thClass, TimeWAT } from "@/components/ui";
import { MANAGERS } from "@/lib/auth";
import { config } from "@/lib/config";
import { localDateWAT } from "@/lib/time";
import { vendorPage } from "@/lib/vendor-page";
import { vendorTransactions } from "@/modules/analytics";
import { listCases } from "@/modules/support";

export const metadata: Metadata = { title: "Transactions" };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const sp = await searchParams;
  const { ctx, m } = await vendorPage("/vendor/transactions", MANAGERS);
  const to = DATE.test(sp.to ?? "") ? sp.to! : localDateWAT();
  const defaultFrom = new Date(`${to}T00:00:00Z`);
  defaultFrom.setUTCDate(defaultFrom.getUTCDate() - 6);
  const from = DATE.test(sp.from ?? "") ? sp.from! : defaultFrom.toISOString().slice(0, 10);
  const [view, cases] = await Promise.all([vendorTransactions(m.vendorId, from, to), listCases(ctx.user.id, { vendorId: m.vendorId, state: "open" })]);
  return (
    <div>
      <PageHeader
        title="Transactions & reconciliation"
        lead={`Every ${config().PAYMENT_MODE === "mock" ? "verified payment" : "payment Cadenro has verified with Novac"}, excess, unmatched amount and confirmed refund as a ledger entry. Payouts are not automated; this is the record you reconcile against your provider statement.`}
        actions={
          <>
            <form className="flex min-w-0 flex-wrap items-center gap-2" action="/vendor/transactions">
              <input type="date" name="from" aria-label="From" defaultValue={from} className="h-9 min-w-0 rounded-control border border-border bg-surface px-2 text-sm" />
              <input type="date" name="to" aria-label="To" defaultValue={to} className="h-9 min-w-0 rounded-control border border-border bg-surface px-2 text-sm" />
              <button type="submit" className="h-9 rounded-control border border-border bg-surface px-3 text-sm hover:bg-surface-2">
                Apply
              </button>
            </form>
            <a href={`/api/v1/vendor/${m.vendorId}/transactions.csv?from=${from}&to=${to}`} className="inline-flex h-9 items-center gap-1 rounded-control bg-primary px-3 text-sm font-medium text-white hover:bg-primary-dark">
              <Download className="size-4" aria-hidden /> CSV
            </a>
          </>
        }
      />
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-label="Totals">
        <Stat label="Verified (primary)" value={<Money kobo={view.totals.primaryKobo} />} tone="success" />
        <Stat label="Excess received" value={<Money kobo={view.totals.excessKobo} />} tone={view.totals.excessKobo !== "0" ? "warning" : undefined} hint="Duplicate payments awaiting refund" />
        <Stat label="Unmatched" value={<Money kobo={view.totals.unmatchedKobo} />} tone={view.totals.unmatchedKobo !== "0" ? "warning" : undefined} hint="Amount mismatches; not allocated" />
        <Stat label="Refunds confirmed" value={<Money kobo={view.totals.refundsKobo} />} />
        <Stat label="Net" value={<Money kobo={view.totals.netKobo} />} />
      </section>

      <Card className="mt-6 p-0">
        <div className="px-5 pt-5">
          <h2 className="font-semibold">Ledger entries</h2>
          <p className="text-xs text-muted">
            {from} to {to}, newest first. Append-only; corrections are new entries.
          </p>
        </div>
        {view.entries.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted">No entries in this range.</p>
        ) : (
          <Table className="mt-3 rounded-t-none border-x-0 border-b-0">
            <thead>
              <tr>
                <th className={thClass}>Recorded</th>
                <th className={thClass}>Type</th>
                <th className={thClass}>Order</th>
                <th className={thClass}>Provider ref</th>
                <th className={thClass}>Mode</th>
                <th className={`${thClass} text-right`}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {view.entries.map((e) => (
                <tr key={e.id}>
                  <td className={tdClass}>
                    <TimeWAT iso={e.recordedAt} withDate />
                  </td>
                  <td className={tdClass}>
                    <Badge tone={e.entryType === "REFUND_CONFIRMED" ? "neutral" : e.classification === "PRIMARY" ? "success" : "warning"}>{e.entryType === "REFUND_CONFIRMED" ? "refund" : e.classification.toLowerCase()}</Badge>
                  </td>
                  <td className={tdClass}>
                    <Link href={`/vendor/orders/${e.orderId}`} className="font-mono text-xs hover:underline">
                      {e.publicReference}
                    </Link>
                  </td>
                  <td className={`${tdClass} font-mono text-xs`}>{e.externalRef ?? "—"}</td>
                  <td className={tdClass}>{e.mode === "mock" ? <Badge tone="warning">mock</Badge> : e.mode ?? "—"}</td>
                  <td className={`${tdClass} text-right`}>
                    <Money kobo={e.amountKobo} />
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 id="cases" className="font-semibold">
            Open cases
          </h2>
          <p className="text-xs text-muted">Payment anomalies are resolved by Cadenro support; fulfilment and cancellation cases by you.</p>
          {cases.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No open cases.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border text-sm">
              {cases.map((c) => (
                <li key={c.id} className="py-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={c.severity === "HIGH" ? "danger" : "warning"}>{c.type.replace(/_/g, " ").toLowerCase()}</Badge>
                    <span className="text-xs text-muted">
                      <TimeWAT iso={c.createdAt} withDate />
                    </span>
                  </div>
                  <p className="mt-1">{c.summary}</p>
                  {c.orderId && (
                    <Link href={`/vendor/orders/${c.orderId}`} className="text-xs text-primary underline">
                      Open order {c.publicReference}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold">Refund requests</h2>
          <p className="text-xs text-muted">A request is not a refund. Refunds are recorded only when confirmed with provider evidence by support.</p>
          {view.refundCases.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No refund requests.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border text-sm">
              {view.refundCases.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <Link href={`/vendor/orders/${r.orderId}`} className="font-mono text-xs hover:underline">
                      {r.publicReference}
                    </Link>
                    <p className="text-muted">{r.reason}</p>
                  </div>
                  <div className="text-right">
                    <Badge tone={r.state === "CONFIRMED" ? "success" : r.state === "REJECTED" ? "neutral" : "warning"}>{r.state.toLowerCase()}</Badge>
                    <p className="tabular text-xs text-muted">
                      <Money kobo={r.approvedAmountKobo ?? r.requestedAmountKobo} />
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      {view.entries.length === 0 && cases.length === 0 && view.refundCases.length === 0 && (
        <div className="mt-6">
          <EmptyState title="Nothing to reconcile yet" body="Entries appear as soon as a payment is verified." />
        </div>
      )}
    </div>
  );
}
