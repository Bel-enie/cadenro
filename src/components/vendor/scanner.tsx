"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, CheckCircle2, XCircle } from "lucide-react";
import { api, isApiError } from "@/lib/client-api";
import { newIdempotencyKey } from "@/lib/cart";
import type { PickupPreview, RedeemResult } from "@/modules/fulfilment";
import { Badge, Button, inputClass, Notice, TimeWAT } from "@/components/ui";

type Detector = {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue: string }>>;
};
type DetectorCtor = new (opts: { formats: string[] }) => Detector;

interface Recent {
  at: string;
  ref: string;
  result: "collected" | "replayed" | "rejected";
  note: string;
}

const FRIENDLY: Record<string, string> = {
  TOKEN_INVALID:
    "This code is not valid for your vendor. Check the student is at the right counter.",
  TOKEN_EXPIRED:
    "This code has expired. Ask the student to refresh it in their order page.",
  ALREADY_COLLECTED:
    "This order was already handed over. Do not hand over a second portion.",
  FORBIDDEN: "Your role cannot redeem pickups here.",
  RATE_LIMITED: "Too many scans in a short time. Pause for a moment.",
  INVALID_TRANSITION: "This order is not ready for handover.",
};

export function PickupScanner({ vendorId }: { vendorId: string }) {
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState<PickupPreview | null>(null);
  const [confirmKey, setConfirmKey] = useState<string>("");
  const [result, setResult] = useState<RedeemResult | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [camera, setCamera] = useState<
    "off" | "starting" | "on" | "unsupported" | "denied"
  >("off");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<Detector | null>(null);
  const loopRef = useRef<number | null>(null);

  const stopCamera = useCallback(() => {
    if (loopRef.current) window.clearInterval(loopRef.current);
    loopRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamera((c) => (c === "on" || c === "starting" ? "off" : c));
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const validate = useCallback(
    async (raw: string) => {
      const value = raw.trim();
      if (!value) return;
      setBusy(true);
      setError(null);
      setResult(null);
      try {
        const p = await api<PickupPreview>(
          `/api/v1/vendor/${vendorId}/pickup/validate`,
          { method: "POST", json: { code: value } },
        );
        setPreview(p);
        setCode(value);
        setConfirmKey(newIdempotencyKey());
      } catch (e) {
        const c = isApiError(e) ? e.code : "UNKNOWN";
        const message =
          FRIENDLY[c] ??
          (isApiError(e) ? e.message : "Could not validate the code.");
        setError({ code: c, message });
        setRecent((r) =>
          [
            {
              at: new Date().toISOString(),
              ref: value.length > 24 ? `${value.slice(0, 12)}…` : value,
              result: "rejected" as const,
              note: message,
            },
            ...r,
          ].slice(0, 12),
        );
      } finally {
        setBusy(false);
      }
    },
    [vendorId],
  );

  async function startCamera() {
    const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor })
      .BarcodeDetector;
    if (!Ctor || !navigator.mediaDevices?.getUserMedia) {
      setCamera("unsupported");
      return;
    }
    setCamera("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      detectorRef.current = new Ctor({ formats: ["qr_code"] });
      setCamera("on");
      loopRef.current = window.setInterval(async () => {
        const v = videoRef.current;
        const d = detectorRef.current;
        if (!v || !d || v.readyState < 2) return;
        try {
          const found = await d.detect(v);
          const hit = found[0]?.rawValue;
          if (hit) {
            stopCamera();
            await validate(hit);
          }
        } catch {
          /* ignore frame errors */
        }
      }, 350);
    } catch {
      setCamera("denied");
    }
  }

  async function confirm() {
    if (!preview || !confirmKey) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<RedeemResult>(
        `/api/v1/vendor/${vendorId}/pickup/redeem`,
        { method: "POST", idempotencyKey: confirmKey, json: { code } },
      );
      setResult(r);
      setPreview(null);
      setRecent((x) =>
        [
          {
            at: r.collectedAt,
            ref: r.publicReference,
            result: r.replayed ? ("replayed" as const) : ("collected" as const),
            note: r.replayed
              ? "Same request replayed; already collected"
              : "Handed over",
          },
          ...x,
        ].slice(0, 12),
      );
    } catch (e) {
      const c = isApiError(e) ? e.code : "UNKNOWN";
      const message =
        FRIENDLY[c] ??
        (isApiError(e) ? e.message : "Could not confirm the handover.");
      setError({ code: c, message });
      if (
        c === "ALREADY_COLLECTED" ||
        c === "TOKEN_INVALID" ||
        c === "TOKEN_EXPIRED"
      )
        setPreview(null);
      setRecent((r) =>
        [
          {
            at: new Date().toISOString(),
            ref: preview.publicReference,
            result: "rejected" as const,
            note: message,
          },
          ...r,
        ].slice(0, 12),
      );
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setPreview(null);
    setResult(null);
    setError(null);
    setCode("");
    setConfirmKey("");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <div className="rounded-card border border-border bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Scan QR</h2>
            {camera === "on" ? (
              <Button variant="secondary" size="sm" onClick={stopCamera}>
                <CameraOff className="size-4" aria-hidden /> Stop camera
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void startCamera()}
                disabled={camera === "starting"}
              >
                <Camera className="size-4" aria-hidden />{" "}
                {camera === "starting" ? "Starting…" : "Start camera"}
              </Button>
            )}
          </div>
          <div className="mt-3 aspect-video overflow-hidden rounded-control bg-ink">
            <video
              ref={videoRef}
              className={`h-full w-full object-cover ${camera === "on" ? "" : "hidden"}`}
              muted
              playsInline
              aria-label="Camera preview"
            />
            {camera !== "on" && (
              <div className="grid h-full place-items-center p-6 text-center text-sm text-white/70">
                {camera === "unsupported"
                  ? "This browser cannot scan QR codes natively. Use the manual code below."
                  : camera === "denied"
                    ? "Camera permission was denied. Use the manual code below."
                    : "Camera is off."}
              </div>
            )}
          </div>
        </div>
        <form
          className="rounded-card border border-border bg-surface p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void validate(code);
          }}
        >
          <label htmlFor="manual" className="font-semibold">
            Or enter the manual code
          </label>
          <p className="text-xs text-muted">
            10 characters, shown under the student&apos;s QR (letters and
            digits; dashes optional).
          </p>
          <div className="mt-2 flex gap-2">
            <input
              id="manual"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              placeholder="XXXXX-XXXXX"
              className={`${inputClass} font-mono uppercase tracking-widest`}
            />
            <Button type="submit" disabled={busy || !code.trim()}>
              {busy && !preview ? "Checking…" : "Check"}
            </Button>
          </div>
        </form>

        {error && (
          <Notice
            tone={error.code === "ALREADY_COLLECTED" ? "danger" : "warning"}
            title={
              error.code === "ALREADY_COLLECTED"
                ? "Already collected"
                : error.code === "TOKEN_INVALID"
                  ? "Not valid here"
                  : undefined
            }
          >
            {error.message}
          </Notice>
        )}

        {preview && (
          <div
            className="rounded-card border-2 border-primary bg-surface p-5"
            role="region"
            aria-label="Order preview"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs text-muted">
                  {preview.publicReference}
                </p>
                <p className="text-xl font-semibold">{preview.customerLabel}</p>
                <p className="text-sm text-muted">Window {preview.window}</p>
              </div>
              <Badge tone="success">Valid</Badge>
            </div>
            <ul className="mt-3 text-base">
              {preview.items.map((i, idx) => (
                <li key={idx}>
                  <span className="font-semibold">{i.quantity}×</span> {i.name}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted">
              Code valid until <TimeWAT iso={preview.tokenExpiresAt} />. Confirm
              only when the food is handed over.
            </p>
            <div className="mt-4 flex gap-2">
              <Button size="lg" onClick={() => void confirm()} disabled={busy}>
                <CheckCircle2 className="size-5" aria-hidden />{" "}
                {busy ? "Confirming…" : "Confirm handover"}
              </Button>
              <Button variant="ghost" size="lg" onClick={reset}>
                <XCircle className="size-5" aria-hidden /> Cancel
              </Button>
            </div>
          </div>
        )}

        {result && (
          <Notice
            tone="success"
            title={result.replayed ? "Already recorded" : "Collected"}
          >
            <p>
              {result.publicReference} for {result.customerLabel}:{" "}
              {result.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}.
              Recorded <TimeWAT iso={result.collectedAt} />.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={reset}
            >
              Next student
            </Button>
          </Notice>
        )}
      </div>

      <aside className="rounded-card border border-border bg-surface p-5">
        <h2 className="font-semibold">This session</h2>
        <p className="text-xs text-muted">
          Local to this device. Every attempt, including rejections, is also
          recorded server-side.
        </p>
        <ul className="mt-3 space-y-2 text-sm">
          {recent.length === 0 && <li className="text-muted">No scans yet.</li>}
          {recent.map((r, i) => (
            <li
              key={i}
              className="flex items-start justify-between gap-2 border-b border-border/70 pb-2"
            >
              <div>
                <p className="font-mono text-xs">{r.ref}</p>
                <p className="text-xs text-muted">{r.note}</p>
              </div>
              <Badge
                tone={
                  r.result === "collected"
                    ? "success"
                    : r.result === "replayed"
                      ? "info"
                      : "danger"
                }
              >
                {r.result}
              </Badge>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
