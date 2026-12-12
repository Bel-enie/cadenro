"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CalendarClock, CheckCircle2, ChefHat, FileText, Info, Minus, Plus, Send, TriangleAlert } from "lucide-react";
import { Badge, Button, Card, cn, inputClass, textareaClass } from "@/components/ui";
import { api, isApiError } from "@/lib/client-api";
import { newIdempotencyKey } from "@/lib/cart";
import { formatNaira } from "@/lib/money";
import { formatDateTimeWAT, formatDateWAT, formatTimeWAT } from "@/lib/time";
import { CUSTOMER_LABEL, KITCHEN_LABEL, STATUS_TONE } from "@/modules/events/labels";
import type { EventDetailDto, EventQuoteDto, QuotePreview } from "@/modules/events";

type Viewer = "CUSTOMER" | "KITCHEN";

/** Keeps an enquiry fresh: polls every 5 s while the tab is visible (no websockets needed for a conversation). */
function usePolledEvent(initial: EventDetailDto, url: string) {
  const [detail, setDetail] = useState(initial);
  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await api<EventDetailDto>(url);
        if (!stopped) setDetail(next);
      } catch {
        // A missed poll is retried on the next tick; the page keeps the last good state.
      }
    };
    const id = window.setInterval(tick, 5000);
    const onVisible = () => void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [url]);
  return [detail, setDetail] as const;
}

export function EventStatusBadge({ status, viewer }: { status: EventDetailDto["status"]; viewer: Viewer }) {
  return <Badge tone={STATUS_TONE[status]}>{viewer === "CUSTOMER" ? CUSTOMER_LABEL[status] : KITCHEN_LABEL[status]}</Badge>;
}

// ---------------------------------------------------------------------------
// Conversation
// ---------------------------------------------------------------------------

function Thread({ detail, viewer, postUrl, onPosted }: { detail: EventDetailDto; viewer: Viewer; postUrl: string; onPosted: (d: EventDetailDto) => void }) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const count = detail.messages.length;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [count]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      onPosted(await api<EventDetailDto>(postUrl, { method: "POST", json: { body } }));
      setBody("");
    } catch (err) {
      setError(isApiError(err) ? err.message : "Could not send. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const mine = viewer === "CUSTOMER" ? "CUSTOMER" : "KITCHEN";
  return (
    <Card className="flex flex-col p-0">
      <div className="flex items-center gap-3 border-b border-border px-5 py-4">
        <span aria-hidden className="grid size-10 place-items-center rounded-full bg-primary-soft text-primary-dark">
          <ChefHat className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold">{viewer === "CUSTOMER" ? detail.vendor.name : detail.customerName}</p>
          <p className="text-xs text-muted">Event conversation · {detail.reference}</p>
        </div>
      </div>
      <ol className="flex max-h-[28rem] min-h-48 flex-col gap-3 overflow-y-auto px-5 py-4" aria-label="Messages" aria-live="polite">
        {detail.messages.length === 0 && <li className="text-center text-sm text-muted">No messages yet.</li>}
        {detail.messages.map((m) =>
          m.side === "SYSTEM" ? (
            <li key={m.id} className="mx-auto flex max-w-[92%] items-start gap-2 rounded-control bg-surface-2 px-3 py-2 text-xs text-muted">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>
                {m.body} <span className="whitespace-nowrap text-faint">· {formatDateTimeWAT(m.createdAt)}</span>
              </span>
            </li>
          ) : (
            <li key={m.id} className={cn("flex", m.side === mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[85%] rounded-[18px] px-4 py-2.5 text-sm", m.side === mine ? "rounded-br-md bg-primary-soft text-ink" : "rounded-bl-md border border-border bg-surface-2 text-ink")}>
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className="mt-1 text-right text-[11px] text-muted">
                  {m.side === mine ? "You" : m.authorName ?? (m.side === "KITCHEN" ? detail.vendor.name : detail.customerName)} · {formatTimeWAT(m.createdAt)}
                </p>
              </div>
            </li>
          ),
        )}
        <div ref={endRef} />
      </ol>
      {detail.can.message ? (
        <form onSubmit={send} className="flex items-end gap-2 border-t border-border px-4 py-3">
          <label htmlFor="event-message" className="sr-only">
            Write a message
          </label>
          <textarea
            id="event-message"
            rows={1}
            maxLength={1000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(e);
              }
            }}
            placeholder="Write a message…"
            className={cn(textareaClass, "min-h-11 flex-1 resize-none")}
          />
          <Button type="submit" disabled={busy || !body.trim()} aria-label="Send message" className="h-11 px-3">
            <Send className="size-4" aria-hidden />
          </Button>
        </form>
      ) : (
        <p className="border-t border-border px-5 py-3 text-xs text-muted">This enquiry is closed.</p>
      )}
      {error && (
        <p role="alert" className="px-5 pb-3 text-xs text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Quotation card
// ---------------------------------------------------------------------------

function quoteBadge(q: EventQuoteDto, viewer: Viewer): { label: string; tone: "info" | "success" | "warning" | "neutral" } {
  if (q.status === "SUPERSEDED") return { label: "Replaced", tone: "neutral" };
  if (q.status === "CHANGES_REQUESTED") return { label: "Changes requested", tone: "warning" };
  if (q.status === "ACCEPTED") return { label: "Accepted", tone: "success" };
  if (q.expired) return { label: "Expired", tone: "neutral" };
  return { label: viewer === "CUSTOMER" ? "Awaiting your acceptance" : "Awaiting acceptance", tone: "info" };
}

export function QuoteCard({ quote, viewer, children }: { quote: EventQuoteDto; viewer: Viewer; children?: React.ReactNode }) {
  const b = quoteBadge(quote, viewer);
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <FileText className="size-4 text-primary" aria-hidden /> Catering quotation <span className="text-muted">v{quote.version}</span>
        </h2>
        <Badge tone={b.tone}>{b.label}</Badge>
      </div>
      <dl className="mt-4 divide-y divide-border border-y border-border text-sm">
        {quote.items.map((i) => (
          <div key={i.menuItemId} className="flex items-start justify-between gap-3 py-2.5">
            <dt>
              {i.name} × {i.quantity}
              <span className="block text-xs text-muted">{formatNaira(i.unitPriceKobo)} each</span>
            </dt>
            <dd className="tabular font-medium">{formatNaira(i.lineTotalKobo)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-3 py-2.5">
          <dt className="text-muted">Collection</dt>
          <dd className="text-right">{quote.collection.label}</dd>
        </div>
        {quote.terms && (
          <div className="flex justify-between gap-3 py-2.5">
            <dt className="text-muted">Terms</dt>
            <dd className="max-w-[65%] text-right">{quote.terms}</dd>
          </div>
        )}
        {quote.feeKobo !== "0" && (
          <div className="flex justify-between gap-3 py-2.5">
            <dt className="text-muted">Service fee</dt>
            <dd className="tabular">{formatNaira(quote.feeKobo)}</dd>
          </div>
        )}
      </dl>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Total</p>
          <p className="tabular text-3xl font-bold tracking-tight">{formatNaira(quote.totalKobo)}</p>
        </div>
        {quote.status === "SENT" && !quote.expired && <p className="text-right text-xs text-muted">Valid until {formatDateTimeWAT(quote.expiresAt)} WAT</p>}
      </div>
      {children}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Customer
// ---------------------------------------------------------------------------

export function CustomerEventView({ initial }: { initial: EventDetailDto }) {
  const router = useRouter();
  const base = `/api/v1/events/${initial.id}`;
  const [detail, setDetail] = usePolledEvent(initial, base);
  const [busy, setBusy] = useState<null | "accept" | "changes" | "cancel">(null);
  const [error, setError] = useState<string | null>(null);
  const [changes, setChanges] = useState<string | null>(null);
  const acceptKey = useRef(newIdempotencyKey());
  const q = detail.liveQuote;

  async function accept() {
    if (!q) return;
    setBusy("accept");
    setError(null);
    try {
      const r = await api<{ orderId: string }>(`${base}/quotes/${q.id}/accept`, { method: "POST", idempotencyKey: acceptKey.current });
      router.push(`/app/checkout/${r.orderId}`);
    } catch (err) {
      setError(isApiError(err) ? err.message : "Could not accept. Try again.");
      acceptKey.current = newIdempotencyKey();
      setBusy(null);
    }
  }

  async function requestChanges(e: React.FormEvent) {
    e.preventDefault();
    if (!q || !changes?.trim()) return;
    setBusy("changes");
    setError(null);
    try {
      setDetail(await api<EventDetailDto>(`${base}/quotes/${q.id}/changes`, { method: "POST", json: { body: changes } }));
      setChanges(null);
    } catch (err) {
      setError(isApiError(err) ? err.message : "Could not send. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function cancel() {
    if (!window.confirm("Cancel this enquiry? The kitchen will be told, and nothing will be charged.")) return;
    setBusy("cancel");
    setError(null);
    try {
      setDetail(await api<EventDetailDto>(`${base}/cancel`, { method: "POST" }));
    } catch (err) {
      setError(isApiError(err) ? err.message : "Could not cancel. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <Thread detail={detail} viewer="CUSTOMER" postUrl={`${base}/messages`} onPosted={setDetail} />
      <div className="flex flex-col gap-5">
        {q ? (
          <QuoteCard quote={q} viewer="CUSTOMER">
            {detail.status === "QUOTED" && detail.can.accept && (
              <div className="mt-5 flex flex-col gap-2">
                <Button onClick={accept} disabled={busy !== null} className="w-full">
                  {busy === "accept" ? "Checking the kitchen's time…" : "Accept & pay with Novac"}
                </Button>
                {detail.can.requestChanges && changes === null && (
                  <Button variant="secondary" onClick={() => setChanges("")} disabled={busy !== null} className="w-full">
                    Request changes
                  </Button>
                )}
                <p className="text-xs text-muted">Accepting holds the kitchen&apos;s time for 30 minutes while you pay. The booking is confirmed only after Cadenro verifies the payment with Novac.</p>
              </div>
            )}
            {detail.status === "AWAITING_PAYMENT" && detail.order && (
              <div className="mt-5 flex flex-col gap-2">
                <Button href={`/app/checkout/${detail.order.id}`} className="w-full">
                  Continue to payment
                </Button>
                {detail.order.holdExpiresAt && <p className="text-xs text-muted">The kitchen&apos;s time is held until {formatTimeWAT(detail.order.holdExpiresAt)} WAT.</p>}
              </div>
            )}
            {(detail.status === "CONFIRMED" || detail.status === "COMPLETED" || detail.status === "NEEDS_ATTENTION") && detail.order && (
              <div className="mt-5 flex flex-col gap-2">
                <p className="flex items-center gap-2 text-sm text-success">
                  <CheckCircle2 className="size-4" aria-hidden /> Paid and verified · {detail.order.reference}
                </p>
                <Button href={`/app/orders/${detail.order.id}`} variant="secondary" className="w-full">
                  {detail.status === "CONFIRMED" ? "Booking and pickup code" : "View the order"}
                </Button>
              </div>
            )}
            {changes !== null && (
              <form onSubmit={requestChanges} className="mt-4 flex flex-col gap-2">
                <label htmlFor="changes" className="text-sm font-medium">
                  What would you like changed?
                </label>
                <textarea id="changes" rows={3} maxLength={1000} value={changes} onChange={(e) => setChanges(e.target.value)} className={textareaClass} placeholder="e.g. Could you add 20 bottles of zobo and collect at 16:30?" />
                <div className="flex gap-2">
                  <Button type="submit" disabled={busy !== null || !changes.trim()}>
                    Send to the kitchen
                  </Button>
                  <Button variant="ghost" onClick={() => setChanges(null)}>
                    Back
                  </Button>
                </div>
              </form>
            )}
          </QuoteCard>
        ) : (
          <Card className="p-5">
            <h2 className="font-semibold">Quotation</h2>
            <p className="mt-1 text-sm text-muted">{detail.status === "NEW" ? `${detail.vendor.name} has your enquiry. Their quotation will appear here, and you will get an alert.` : "No quotation."}</p>
          </Card>
        )}
        <RequestFacts detail={detail} viewer="CUSTOMER" />
        {error && (
          <p role="alert" className="rounded-control border border-danger/25 bg-danger-bg px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        {detail.can.cancel && (
          <button type="button" onClick={cancel} disabled={busy !== null} className="self-start text-sm text-muted underline-offset-4 hover:text-danger hover:underline">
            Cancel this enquiry
          </button>
        )}
      </div>
    </div>
  );
}

function RequestFacts({ detail, viewer }: { detail: EventDetailDto; viewer: Viewer }) {
  return (
    <Card className="p-5 text-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">The request</h2>
        <EventStatusBadge status={detail.status} viewer={viewer} />
      </div>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
        <dt className="text-muted">Date</dt>
        <dd>{formatDateWAT(`${detail.eventDate}T12:00:00Z`)}</dd>
        <dt className="text-muted">Guests</dt>
        <dd>{detail.guestCount}</dd>
        {detail.budgetKobo && (
          <>
            <dt className="text-muted">Budget</dt>
            <dd>{formatNaira(detail.budgetKobo)}</dd>
          </>
        )}
        {detail.requestedItems.length > 0 && (
          <>
            <dt className="text-muted">Dishes</dt>
            <dd>{detail.requestedItems.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</dd>
          </>
        )}
      </dl>
      {detail.history.length > 0 && (
        <details className="mt-3 text-xs text-muted">
          <summary className="cursor-pointer">Earlier versions ({detail.history.length})</summary>
          <ul className="mt-2 space-y-1">
            {detail.history.map((h) => (
              <li key={h.id}>
                v{h.version}: {formatNaira(h.totalKobo)}, {h.collection.label} · {h.status === "SUPERSEDED" ? "replaced" : h.status.toLowerCase()}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Kitchen
// ---------------------------------------------------------------------------

export interface MenuChoice {
  id: string;
  name: string;
  priceKobo: string;
}
export interface WindowChoice {
  date: string;
  slots: Array<{ id: string; label: string }>;
}

interface DraftLine {
  menuItemId: string;
  quantity: number;
  unitNaira: string;
}

function QuoteBuilder({ detail, base, menu, windows, onSent }: { detail: EventDetailDto; base: string; menu: MenuChoice[]; windows: WindowChoice[]; onSent: (d: EventDetailDto) => void }) {
  const price = (id: string) => String(Number(menu.find((m) => m.id === id)?.priceKobo ?? "0") / 100);
  const initialLines: DraftLine[] = (detail.liveQuote?.items.map((i) => ({ menuItemId: i.menuItemId, quantity: i.quantity, unitNaira: String(Number(i.unitPriceKobo) / 100) })) ??
    detail.requestedItems.filter((i) => menu.some((m) => m.id === i.menuItemId)).map((i) => ({ menuItemId: i.menuItemId, quantity: i.quantity, unitNaira: price(i.menuItemId) }))) as DraftLine[];
  const [lines, setLines] = useState<DraftLine[]>(initialLines.length ? initialLines : menu[0] ? [{ menuItemId: menu[0].id, quantity: detail.guestCount, unitNaira: price(menu[0].id) }] : []);
  const firstDate = windows.find((w) => w.date === detail.eventDate)?.date ?? windows[0]?.date ?? "";
  const [date, setDate] = useState(detail.liveQuote?.collection.date && windows.some((w) => w.date === detail.liveQuote!.collection.date) ? detail.liveQuote.collection.date : firstDate);
  const daySlots = useMemo(() => windows.find((w) => w.date === date)?.slots ?? [], [windows, date]);
  const lastSlotOf = (d: string) => {
    const slots = windows.find((w) => w.date === d)?.slots ?? [];
    return slots[slots.length - 1]?.id ?? "";
  };
  const [slotId, setSlotId] = useState<string>(() => {
    const kept = detail.liveQuote?.collection.slotId;
    return kept && daySlots.some((s) => s.id === kept) ? kept : lastSlotOf(date);
  });
  const [terms, setTerms] = useState(detail.liveQuote?.terms ?? "");
  const [validHours, setValidHours] = useState(48);
  const [preview, setPreview] = useState<QuotePreview | null>(null);
  const [busy, setBusy] = useState<null | "check" | "send">(null);
  const [error, setError] = useState<string | null>(null);

  const payload = () => ({
    slotId,
    items: lines.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity, unitPriceKobo: Math.round(Number(l.unitNaira) * 100) })),
    terms,
    validHours,
  });
  const draftTotal = lines.reduce((n, l) => n + Math.round(Number(l.unitNaira) * 100 || 0) * (l.quantity || 0), 0);
  const edit = (i: number, patch: Partial<DraftLine>) => {
    setPreview(null);
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  };

  async function check() {
    setBusy("check");
    setError(null);
    try {
      setPreview(await api<QuotePreview>(`${base}/quotes/preview`, { method: "POST", json: payload() }));
    } catch (err) {
      setError(isApiError(err) ? err.message : "Could not check. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function send() {
    setBusy("send");
    setError(null);
    try {
      const r = await api<{ event: EventDetailDto }>(`${base}/quotes`, { method: "POST", json: payload() });
      setPreview(null);
      onSent(r.event);
    } catch (err) {
      setError(isApiError(err) ? err.message : "Could not send. Try again.");
      const problems = isApiError(err) && err.details && typeof err.details === "object" ? (err.details as { problems?: string[] }).problems : undefined;
      if (problems?.length) setPreview(null);
    } finally {
      setBusy(null);
    }
  }

  if (!windows.length) {
    return (
      <Card className="p-5 text-sm">
        <h2 className="font-semibold">{detail.liveQuote ? "Revise the quotation" : "Send a quotation"}</h2>
        <p className="mt-1 text-muted">You have no open collection windows ahead. Add a service day under Pickup times, then quote a window on it.</p>
        <Button href="/vendor/service-days" variant="secondary" className="mt-3">
          Pickup times
        </Button>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <h2 className="font-semibold">{detail.liveQuote ? "Revise the quotation" : "Send a quotation"}</h2>
      <p className="mt-1 text-xs text-muted">A new version replaces the current one. Cadenro checks your stations, batch sizes and preparation times before it is sent.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="q-date" className="text-sm font-medium">
            Collection day
          </label>
          <select id="q-date" value={date} onChange={(e) => { setPreview(null); setDate(e.target.value); setSlotId(lastSlotOf(e.target.value)); }} className={inputClass}>
            {windows.map((w) => (
              <option key={w.date} value={w.date}>
                {formatDateWAT(`${w.date}T12:00:00Z`)}
                {w.date === detail.eventDate ? " (requested)" : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="q-slot" className="text-sm font-medium">
            Window
          </label>
          <select id="q-slot" value={slotId} onChange={(e) => { setPreview(null); setSlotId(e.target.value); }} className={inputClass}>
            {daySlots.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Dishes</legend>
        <ul className="mt-2 flex flex-col gap-2">
          {lines.map((l, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem_auto] items-center gap-2">
              <select aria-label={`Dish ${i + 1}`} value={l.menuItemId} onChange={(e) => edit(i, { menuItemId: e.target.value, unitNaira: price(e.target.value) })} className={cn(inputClass, "px-2")}>
                {menu.map((m) => (
                  <option key={m.id} value={m.id} disabled={m.id !== l.menuItemId && lines.some((x) => x.menuItemId === m.id)}>
                    {m.name}
                  </option>
                ))}
              </select>
              <input aria-label={`Portions of dish ${i + 1}`} type="number" min={1} max={1000} value={l.quantity} onChange={(e) => edit(i, { quantity: Number(e.target.value) })} className={cn(inputClass, "px-2 tabular")} />
              <div className="relative">
                <span aria-hidden className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-sm text-muted">
                  ₦
                </span>
                <input aria-label={`Price per portion of dish ${i + 1}, in naira`} type="number" min={1} step={50} value={l.unitNaira} onChange={(e) => edit(i, { unitNaira: e.target.value })} className={cn(inputClass, "pl-6 pr-2 tabular")} />
              </div>
              <button type="button" aria-label={`Remove dish ${i + 1}`} disabled={lines.length === 1} onClick={() => { setPreview(null); setLines((ls) => ls.filter((_, j) => j !== i)); }} className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface-2 disabled:opacity-40">
                <Minus className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {lines.length < Math.min(8, menu.length) && (
          <button
            type="button"
            onClick={() => {
              const next = menu.find((m) => !lines.some((l) => l.menuItemId === m.id));
              if (next) {
                setPreview(null);
                setLines((ls) => [...ls, { menuItemId: next.id, quantity: detail.guestCount, unitNaira: price(next.id) }]);
              }
            }}
            className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:text-primary-dark"
          >
            <Plus className="size-4" aria-hidden /> Add a dish
          </button>
        )}
      </fieldset>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="q-terms" className="text-sm font-medium">
            Terms <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="q-terms" maxLength={500} value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="e.g. Packed in takeaway packs; collection at the side window" className={inputClass} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="q-valid" className="text-sm font-medium">
            Valid for
          </label>
          <select id="q-valid" value={validHours} onChange={(e) => setValidHours(Number(e.target.value))} className={inputClass}>
            <option value={24}>1 day</option>
            <option value={48}>2 days</option>
            <option value={72}>3 days</option>
            <option value={168}>7 days</option>
          </select>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-sm text-muted">
          Total <span className="tabular text-lg font-semibold text-ink">{formatNaira(draftTotal > 0 ? draftTotal : 0)}</span>
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={check} disabled={busy !== null || !slotId || !lines.length}>
            {busy === "check" ? "Checking…" : "Check kitchen capacity"}
          </Button>
          <Button onClick={send} disabled={busy !== null || !slotId || !lines.length}>
            {busy === "send" ? "Sending…" : detail.liveQuote ? "Send revision" : "Send quotation"}
          </Button>
        </div>
      </div>

      {preview && (
        <div className={cn("mt-4 rounded-control border p-3 text-sm", preview.fit.fits ? "border-success/25 bg-success-bg" : "border-danger/25 bg-danger-bg")} role="status">
          <p className={cn("flex items-start gap-2 font-medium", preview.fit.fits ? "text-success" : "text-danger")}>
            {preview.fit.fits ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> : <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />}
            {preview.summary}
          </p>
          {!preview.fit.fits && preview.fit.problems.length > 1 && (
            <ul className="mt-2 list-disc space-y-1 pl-6 text-xs text-ink">
              {preview.fit.problems.slice(1).map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
          {preview.fit.batches.length > 0 && (
            <div className="mt-2">
              <p className="flex items-center gap-1.5 text-xs font-medium text-ink">
                <CalendarClock className="size-3.5" aria-hidden /> Batches the planner would add
              </p>
              <ul className="mt-1 space-y-0.5 text-xs text-muted">
                {preview.fit.batches.map((b, i) => (
                  <li key={i} className="tabular">
                    {formatTimeWAT(b.startAt)}–{formatTimeWAT(b.endAt)} · {b.stationName} · {b.quantity} × {b.itemName}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {preview.fit.alreadyAtRisk > 0 && <p className="mt-2 text-xs text-warning">Your plan for that day already has {preview.fit.alreadyAtRisk} portion(s) at risk before this event.</p>}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}

export function KitchenEventView({ initial, vendorId, menu, windows }: { initial: EventDetailDto; vendorId: string; menu: MenuChoice[]; windows: WindowChoice[] }) {
  const base = `/api/v1/vendor/${vendorId}/events/${initial.id}`;
  const [detail, setDetail] = usePolledEvent(initial, base);
  const [error, setError] = useState<string | null>(null);
  const [revising, setRevising] = useState(false);
  const onSent = useCallback(
    (d: EventDetailDto) => {
      setDetail(d);
      setRevising(false);
    },
    [setDetail],
  );

  async function decline() {
    const reason = window.prompt("Decline this enquiry? Add a short note for the customer (optional).", "");
    if (reason === null) return;
    setError(null);
    try {
      setDetail(await api<EventDetailDto>(`${base}/decline`, { method: "POST", json: { reason } }));
    } catch (err) {
      setError(isApiError(err) ? err.message : "Could not decline. Try again.");
    }
  }

  const showBuilder = detail.can.quote && (!detail.liveQuote || revising || detail.status === "CHANGES_REQUESTED" || detail.status === "QUOTE_EXPIRED");
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
      <Thread detail={detail} viewer="KITCHEN" postUrl={`${base}/messages`} onPosted={setDetail} />
      <div className="flex flex-col gap-5">
        <RequestFacts detail={detail} viewer="KITCHEN" />
        {detail.liveQuote && !showBuilder && (
          <QuoteCard quote={detail.liveQuote} viewer="KITCHEN">
            {detail.order && (
              <p className="mt-4 text-sm">
                Order{" "}
                <Link href={`/vendor/orders/${detail.order.id}`} className="font-mono text-primary underline-offset-4 hover:underline">
                  {detail.order.reference}
                </Link>{" "}
                · {KITCHEN_LABEL[detail.status]}
              </p>
            )}
            {detail.can.quote && (
              <Button variant="secondary" onClick={() => setRevising(true)} className="mt-4 w-full">
                Revise the quotation
              </Button>
            )}
          </QuoteCard>
        )}
        {showBuilder && <QuoteBuilder detail={detail} base={base} menu={menu} windows={windows} onSent={onSent} />}
        {detail.status === "AWAITING_PAYMENT" && <p className="text-xs text-muted">The customer accepted and is paying. The order appears on your board and in the plan once Cadenro has verified the payment.</p>}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        {detail.can.decline && (
          <button type="button" onClick={decline} className="self-start text-sm text-muted underline-offset-4 hover:text-danger hover:underline">
            Decline this enquiry
          </button>
        )}
      </div>
    </div>
  );
}
