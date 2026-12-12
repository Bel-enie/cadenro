"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { Button, Card, cn, Field, inputClass, textareaClass } from "@/components/ui";
import { api, isApiError } from "@/lib/client-api";
import { formatNaira } from "@/lib/money";
import type { EventKitchenChoice } from "@/modules/events";

/** The enquiry a customer sends a kitchen: what, when, for how many. Prices are agreed later, in the quotation. */
export function EventRequestForm({ kitchens, initialSlug, today, latest }: { kitchens: EventKitchenChoice[]; initialSlug?: string; today: string; latest: string }) {
  const router = useRouter();
  const [vendorId, setVendorId] = useState(kitchens.find((k) => k.slug === initialSlug)?.id ?? kitchens[0]?.id ?? "");
  const kitchen = useMemo(() => kitchens.find((k) => k.id === vendorId), [kitchens, vendorId]);
  const [title, setTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [guests, setGuests] = useState(50);
  const [budget, setBudget] = useState("");
  const [notes, setNotes] = useState("");
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: string) => setPicked((p) => (p[id] ? Object.fromEntries(Object.entries(p).filter(([k]) => k !== id)) : { ...p, [id]: guests }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ id: string }>("/api/v1/events", {
        method: "POST",
        json: {
          vendorId,
          title,
          eventDate,
          guestCount: guests,
          budgetNaira: budget ? Number(budget) : null,
          notes,
          items: Object.entries(picked).map(([menuItemId, quantity]) => ({ menuItemId, quantity })),
        },
      });
      router.push(`/app/events/${r.id}`);
    } catch (err) {
      setError(isApiError(err) ? err.message : "Could not send the enquiry. Try again.");
      setBusy(false);
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Field label="Kitchen" htmlFor="ev-kitchen">
          <select id="ev-kitchen" value={vendorId} onChange={(e) => { setVendorId(e.target.value); setPicked({}); }} className={inputClass} required>
            {kitchens.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="What is the occasion?" htmlFor="ev-title" hint="A short name the kitchen will see, e.g. Departmental dinner.">
          <input id="ev-title" value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={80} required className={inputClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Date" htmlFor="ev-date">
            <input id="ev-date" type="date" min={today} max={latest} value={eventDate} onChange={(e) => setEventDate(e.target.value)} required className={inputClass} />
          </Field>
          <Field label="Guests" htmlFor="ev-guests" hint="10 to 1,000">
            <input id="ev-guests" type="number" min={10} max={1000} value={guests} onChange={(e) => setGuests(Number(e.target.value))} required className={cn(inputClass, "tabular")} />
          </Field>
          <Field label="Budget (₦, optional)" htmlFor="ev-budget">
            <input id="ev-budget" type="number" min={1} step={1000} value={budget} onChange={(e) => setBudget(e.target.value)} className={cn(inputClass, "tabular")} />
          </Field>
        </div>
        {kitchen && kitchen.items.length > 0 && (
          <fieldset>
            <legend className="text-sm font-medium">Dishes you have in mind (optional)</legend>
            <p className="text-xs text-muted">Menu prices shown; the kitchen quotes the event price.</p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {kitchen.items.map((i) => {
                const on = picked[i.id] !== undefined;
                return (
                  <li key={i.id} className={cn("flex items-center justify-between gap-2 rounded-control border px-3 py-2", on ? "border-primary bg-primary-soft/40" : "border-border")}>
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm">
                      <input type="checkbox" checked={on} onChange={() => toggle(i.id)} className="size-4 accent-[var(--color-primary)]" />
                      <span className="truncate">{i.name}</span>
                      <span className="shrink-0 text-xs text-muted">{formatNaira(i.priceKobo)}</span>
                    </label>
                    {on && (
                      <span className="flex items-center gap-1">
                        <button type="button" aria-label={`Fewer ${i.name}`} onClick={() => setPicked((p) => ({ ...p, [i.id]: Math.max(1, (p[i.id] ?? 1) - 10) }))} className="grid size-7 place-items-center rounded-full border border-border">
                          <Minus className="size-3" aria-hidden />
                        </button>
                        <input aria-label={`Portions of ${i.name}`} type="number" min={1} max={1000} value={picked[i.id]} onChange={(e) => setPicked((p) => ({ ...p, [i.id]: Number(e.target.value) }))} className="h-7 w-14 rounded border border-border bg-surface text-center text-sm tabular" />
                        <button type="button" aria-label={`More ${i.name}`} onClick={() => setPicked((p) => ({ ...p, [i.id]: Math.min(1000, (p[i.id] ?? 0) + 10) }))} className="grid size-7 place-items-center rounded-full border border-border">
                          <Plus className="size-3" aria-hidden />
                        </button>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}
        <Field label="Anything else the kitchen should know?" htmlFor="ev-notes" hint="Collection time, packaging, dietary needs. This starts the conversation.">
          <textarea id="ev-notes" rows={4} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} className={textareaClass} />
        </Field>
        {error && (
          <p role="alert" className="rounded-control border border-danger/25 bg-danger-bg px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={busy || !vendorId}>
            {busy ? "Sending…" : "Send enquiry"}
          </Button>
          <p className="text-xs text-muted">Nothing is charged now. You pay only if you accept the kitchen&apos;s quotation.</p>
        </div>
      </form>
    </Card>
  );
}
