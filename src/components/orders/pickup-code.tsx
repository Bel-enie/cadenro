"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { api, isApiError } from "@/lib/client-api";
import { Button, Card, Notice, TimeWAT } from "@/components/ui";

interface TokenView {
  qrPayload: string;
  manualCode: string;
  expiresAt: string;
  issuedAt: string;
  qrImage: string;
}

type State = { token: TokenView | null; error: string | null; busy: boolean };

function fetchToken(orderId: string, rotate: boolean): Promise<TokenView> {
  return api<TokenView>(`/api/v1/orders/${orderId}/collection-token`, rotate ? { method: "POST" } : {});
}

const describe = (e: unknown) => (isApiError(e) ? e.message : "Could not load your pickup code.");

/** The student's single-use pickup code: QR plus manual fallback. Contains no personal data. */
export function PickupCode({ orderId }: { orderId: string }) {
  const [state, setState] = useState<State>({ token: null, error: null, busy: true });

  useEffect(() => {
    let cancelled = false;
    fetchToken(orderId, false)
      .then((token) => {
        if (!cancelled) setState({ token, error: null, busy: false });
      })
      .catch((e: unknown) => {
        if (!cancelled) setState({ token: null, error: describe(e), busy: false });
      });
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  function rotate() {
    setState((s) => ({ ...s, busy: true, error: null }));
    fetchToken(orderId, true)
      .then((token) => setState({ token, error: null, busy: false }))
      .catch((e: unknown) => setState((s) => ({ ...s, error: describe(e), busy: false })));
  }

  const { token, error, busy } = state;
  return (
    <Card className="p-5">
      <h2 className="font-semibold">Pickup code</h2>
      <p className="mt-1 text-xs text-muted">Show this at the counter. It works once, is signed, and expires after your window plus the vendor&apos;s grace period.</p>
      {error && (
        <Notice tone="danger" className="mt-3">
          {error}
        </Notice>
      )}
      {token ? (
        <div className="mt-4 flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={token.qrImage} alt="Pickup QR code" width={240} height={240} className="rounded-control border border-border bg-white p-2" />
          <p className="mt-3 text-xs uppercase tracking-wide text-muted">Manual code</p>
          <p className="font-mono text-2xl font-semibold tracking-[0.2em]">{token.manualCode}</p>
          <p className="mt-2 text-xs text-muted">
            Valid until <TimeWAT iso={token.expiresAt} withDate />
          </p>
          <Button variant="ghost" size="sm" className="mt-3" disabled={busy} onClick={rotate}>
            <RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} aria-hidden /> Get a fresh code
          </Button>
        </div>
      ) : (
        !error && <p className="mt-4 text-sm text-muted">Loading…</p>
      )}
    </Card>
  );
}
