"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, isApiError } from "@/lib/client-api";
import { Button, Notice, textareaClass } from "@/components/ui";

export function CancelOrderButton({ orderId, paid }: { orderId: string; paid: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<"released" | "requested" | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ kind: "released" | "requested" }>(`/api/v1/orders/${orderId}/cancel`, { method: "POST", json: { reason } });
      setDone(r.kind);
      router.refresh();
    } catch (e) {
      setError(isApiError(e) ? e.message : "Could not cancel.");
    } finally {
      setBusy(false);
    }
  }

  if (done === "released") return <Notice tone="neutral">Reservation released. Nothing was charged.</Notice>;
  if (done === "requested") return <Notice tone="info">Cancellation requested. The vendor&apos;s policy applies; you will be notified of the outcome.</Notice>;

  if (!open) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        {paid ? "Request cancellation" : "Cancel reservation"}
      </Button>
    );
  }
  return (
    <div className="w-full rounded-card border border-border bg-surface p-4">
      <p className="text-sm font-medium">{paid ? "Request a cancellation" : "Cancel this reservation?"}</p>
      <p className="mt-1 text-xs text-muted">{paid ? "Your payment is recorded. Refunds are only recorded once confirmed with evidence; the vendor's disclosed policy applies." : "Your held portions and window are released immediately."}</p>
      {paid && <textarea className={`${textareaClass} mt-3`} rows={2} placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />}
      {error && (
        <Notice tone="danger" className="mt-3">
          {error}
        </Notice>
      )}
      <div className="mt-3 flex gap-2">
        <Button variant="danger" size="sm" disabled={busy} onClick={() => void submit()}>
          {busy ? "Working…" : paid ? "Send request" : "Yes, cancel"}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Keep it
        </Button>
      </div>
    </div>
  );
}
