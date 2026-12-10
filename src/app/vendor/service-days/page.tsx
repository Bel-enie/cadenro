import type { Metadata } from "next";
import { createServiceDayAction, updateBudgetAction, updateSlotAction } from "@/app/vendor/actions";
import { Flash } from "@/components/flash";
import { Badge, Button, Card, EmptyState, Field, inputClass, PageHeader, WindowWAT } from "@/components/ui";
import { MANAGERS } from "@/lib/auth";
import { localDateWAT } from "@/lib/time";
import { vendorPage } from "@/lib/vendor-page";
import { getVendorAdmin } from "@/modules/catalog";

export const metadata: Metadata = { title: "Service days & windows" };

export default async function ServiceDaysPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const { m } = await vendorPage("/vendor/service-days", MANAGERS);
  const vendor = await getVendorAdmin(m.vendorId, 14);
  const days = vendor?.days ?? [];
  const items = vendor?.items ?? [];
  return (
    <div>
      <PageHeader title="Service days & pickup windows" lead="Capacity can never be reduced below what is already held or paid; the server rejects such edits with a clear message. Times are West Africa Time." />
      <Flash ok={sp.ok} error={sp.error} />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {days.length === 0 && <EmptyState title="No upcoming service days" body="Create one on the right. Windows and portion budgets are generated for you." />}
          {days.map((d) => (
            <Card key={d.id} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">{d.localDate}</h2>
                <div className="flex gap-2">
                  {d.serviceEvent && <Badge tone="info">{d.serviceEvent}</Badge>}
                  <Badge>{d.status.toLowerCase()}</Badge>
                </div>
              </div>
              <h3 className="mt-4 text-sm font-medium">Pickup windows</h3>
              <ul className="mt-2 divide-y divide-border text-sm">
                {d.slots.map((s) => (
                  <li key={s.id} className="py-2">
                    <form action={updateSlotAction} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="vendorId" value={m.vendorId} />
                      <input type="hidden" name="slotId" value={s.id} />
                      <span className="w-36 tabular">
                        <WindowWAT start={s.startAt} end={s.endAt} />
                      </span>
                      <span className="w-40 text-xs text-muted">
                        {s.allocatedUnits} paid + {s.heldUnits} held
                      </span>
                      <label className="flex items-center gap-1 text-xs">
                        Capacity
                        <input name="totalUnits" type="number" min={s.allocatedUnits + s.heldUnits} max={1000} defaultValue={s.totalUnits} className="h-8 w-20 rounded-control border border-border bg-surface px-2 text-sm tabular" aria-label={`Capacity for window starting ${s.startAt}`} />
                      </label>
                      <label className="flex items-center gap-1 text-xs">
                        <input type="checkbox" name="active" defaultChecked={s.active} className="accent-primary" /> Open
                      </label>
                      <button type="submit" className="h-8 rounded-control border border-border bg-surface px-2 text-xs hover:bg-surface-2">
                        Save
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
              <h3 className="mt-4 text-sm font-medium">Portion budgets</h3>
              <ul className="mt-2 divide-y divide-border text-sm">
                {d.budgets.map((b) => {
                  const item = items.find((i) => i.id === b.menuItemId);
                  return (
                    <li key={b.id} className="py-2">
                      <form action={updateBudgetAction} className="flex flex-wrap items-center gap-2">
                        <input type="hidden" name="vendorId" value={m.vendorId} />
                        <input type="hidden" name="budgetId" value={b.id} />
                        <span className="w-48 truncate">{item?.name ?? "Archived item"}</span>
                        <span className="w-40 text-xs text-muted">
                          {b.allocatedPortions} paid + {b.heldPortions} held
                        </span>
                        <label className="flex items-center gap-1 text-xs">
                          Total
                          <input name="totalPortions" type="number" min={b.allocatedPortions + b.heldPortions} max={10000} defaultValue={b.totalPortions} className="h-8 w-20 rounded-control border border-border bg-surface px-2 text-sm tabular" aria-label={`Portion budget for ${item?.name ?? "item"}`} />
                        </label>
                        <button type="submit" className="h-8 rounded-control border border-border bg-surface px-2 text-xs hover:bg-surface-2">
                          Save
                        </button>
                      </form>
                    </li>
                  );
                })}
                {d.budgets.length === 0 && <li className="py-2 text-muted">No portion budgets on this day.</li>}
              </ul>
            </Card>
          ))}
        </div>
        <Card className="p-5 lg:sticky lg:top-6 lg:self-start">
          <h2 className="font-semibold">Create a service day</h2>
          <form action={createServiceDayAction} className="mt-3 space-y-3">
            <input type="hidden" name="vendorId" value={m.vendorId} />
            <Field label="Date" htmlFor="localDate">
              <input id="localDate" name="localDate" type="date" required min={localDateWAT()} defaultValue={localDateWAT()} className={inputClass} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="First pickup" htmlFor="openLocal">
                <input id="openLocal" name="openLocal" type="time" required defaultValue="11:30" className={inputClass} />
              </Field>
              <Field label="Last pickup ends" htmlFor="closeLocal">
                <input id="closeLocal" name="closeLocal" type="time" required defaultValue="14:30" className={inputClass} />
              </Field>
              <Field label="Window length (min)" htmlFor="slotMinutes">
                <input id="slotMinutes" name="slotMinutes" type="number" min={5} max={120} required defaultValue={15} className={inputClass} />
              </Field>
              <Field label="Portions per window" htmlFor="unitsPerSlot">
                <input id="unitsPerSlot" name="unitsPerSlot" type="number" min={0} max={1000} required defaultValue={12} className={inputClass} />
              </Field>
              <Field label="Portions per item (day)" htmlFor="portionsPerItem">
                <input id="portionsPerItem" name="portionsPerItem" type="number" min={0} max={10000} required defaultValue={40} className={inputClass} />
              </Field>
              <Field label="Kitchen opens" htmlFor="kitchenOpenLocal" hint="Stations available from">
                <input id="kitchenOpenLocal" name="kitchenOpenLocal" type="time" defaultValue="09:00" className={inputClass} />
              </Field>
            </div>
            <Field label="Event label (optional)" htmlFor="serviceEvent" hint="e.g. Convocation, Exam week">
              <input id="serviceEvent" name="serviceEvent" maxLength={80} className={inputClass} />
            </Field>
            <Button type="submit">Create day</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
