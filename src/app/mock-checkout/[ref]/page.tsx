import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { Wordmark } from "@/components/marketing/site-nav";
import { Button, Card, Money, Notice } from "@/components/ui";
import { config } from "@/lib/config";
import { one } from "@/lib/db";
import { requireContext } from "@/lib/session";
import { getMockTransaction } from "@/modules/payments/mock-provider";
import { settleMockAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Simulated checkout" };

export default async function MockCheckoutPage({ params }: { params: Promise<{ ref: string }> }) {
  if (config().PAYMENT_MODE !== "mock") notFound();
  const { ref } = await params;
  const ctx = await requireContext(`/mock-checkout/${encodeURIComponent(ref)}`);
  const attempt = await one<{ order_id: string; student_id: string; status: string; expected_amount_kobo: string; public_reference: string; vendor_name: string }>(
    `select pa.order_id, o.student_id, pa.status, pa.expected_amount_kobo, o.public_reference, v.name as vendor_name
       from payment_attempts pa join orders o on o.id = pa.order_id join vendors v on v.id = o.vendor_id where pa.merchant_reference = $1`,
    [ref],
  );
  if (!attempt || attempt.student_id !== ctx.user.id) notFound();
  const txn = await getMockTransaction(ref);
  const settled = txn && txn.status !== "pending";

  return (
    <div className="min-h-dvh bg-[#f3efe6]">
      <header className="mx-auto flex max-w-xl items-center justify-between px-4 py-4">
        <Wordmark />
        <span className="rounded-full border border-warning/40 bg-warning-bg px-3 py-1 text-xs font-semibold uppercase tracking-wide text-warning">Simulated provider</span>
      </header>
      <main id="main" className="mx-auto max-w-xl px-4 pb-16">
        <Notice tone="warning" title="This is not a real payment page">
          <p>
            Cadenro is running in sample mode with simulated payments. No money moves and no card details are requested. This page stands in for the payment provider so the end-to-end flow can be demonstrated; the real Novac integration is a separate, documented adapter (see docs/novac-contract.md).
          </p>
        </Notice>
        <Card className="mt-4 p-6">
          <p className="text-xs uppercase tracking-wide text-muted">Paying</p>
          <p className="mt-1 text-3xl font-semibold tabular">
            <Money kobo={attempt.expected_amount_kobo} />
          </p>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted">To</dt>
            <dd>{attempt.vendor_name} (via Cadenro)</dd>
            <dt className="text-muted">Order</dt>
            <dd className="font-mono">{attempt.public_reference}</dd>
            <dt className="text-muted">Reference</dt>
            <dd className="font-mono">{ref}</dd>
            <dt className="text-muted">Provider status</dt>
            <dd>{txn?.status ?? "not created"}</dd>
          </dl>
          {settled ? (
            <div className="mt-6 space-y-3">
              <Notice tone={txn.status === "success" ? "success" : "neutral"}>This simulated transaction is already {txn.status}. The order page shows what the server verified.</Notice>
              <Button href={`/app/orders/${attempt.order_id}`}>Back to your order</Button>
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              <form action={settleMockAction} className="grid gap-2 sm:grid-cols-2">
                <input type="hidden" name="ref" value={ref} />
                <button name="outcome" value="success" className="h-12 rounded-control bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark sm:col-span-2">
                  Simulate successful payment
                </button>
                <button name="outcome" value="failed" className="h-11 rounded-control border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-2">
                  Simulate failed payment
                </button>
                <button name="outcome" value="pending" className="h-11 rounded-control border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-2">
                  Leave pending and return
                </button>
              </form>
              <details className="rounded-control border border-dashed border-border p-3 text-sm">
                <summary className="flex cursor-pointer items-center gap-2 font-medium">
                  <AlertTriangle className="size-4 text-warning" aria-hidden /> Failure fixtures (for testing exception handling)
                </summary>
                <p className="mt-2 text-muted">These exercise the server&apos;s mismatch handling. Neither should ever confirm the order as paid.</p>
                <form action={settleMockAction} className="mt-3 grid gap-2 sm:grid-cols-2">
                  <input type="hidden" name="ref" value={ref} />
                  <button name="outcome" value="wrong_amount" className="h-10 rounded-control border border-warning/40 bg-warning-bg px-3 text-sm font-medium text-warning">
                    Pay the wrong amount
                  </button>
                  <button name="outcome" value="wrong_merchant" className="h-10 rounded-control border border-warning/40 bg-warning-bg px-3 text-sm font-medium text-warning">
                    Pay a different merchant
                  </button>
                </form>
              </details>
              <p className="text-xs text-muted">
                Changed your mind?{" "}
                <Link href={`/app/orders/${attempt.order_id}`} className="underline">
                  Return without paying
                </Link>
                . Your reservation keeps its original expiry.
              </p>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}
