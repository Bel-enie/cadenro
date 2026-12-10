import type { Metadata } from "next";
import { archiveMenuItemAction, createMenuItemAction, updateMenuItemAction } from "@/app/vendor/actions";
import { Flash } from "@/components/flash";
import { Badge, Button, Card, EmptyState, Field, inputClass, Money, PageHeader, textareaClass } from "@/components/ui";
import { MANAGERS } from "@/lib/auth";
import { vendorPage } from "@/lib/vendor-page";
import { getVendorAdmin, type MenuItemDto } from "@/modules/catalog";

export const metadata: Metadata = { title: "Menu" };

function ItemFields({ item, stations, idPrefix }: { item?: MenuItemDto; stations: Array<{ id: string; name: string }>; idPrefix: string }) {
  const id = (k: string) => `${idPrefix}-${k}`;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Name" htmlFor={id("name")}>
        <input id={id("name")} name="name" required maxLength={80} defaultValue={item?.name} className={inputClass} />
      </Field>
      <Field label="Category" htmlFor={id("category")} hint="Students filter by this">
        <input id={id("category")} name="category" maxLength={40} defaultValue={item?.category ?? "Meals"} className={inputClass} />
      </Field>
      <Field label="Price (₦)" htmlFor={id("price")} hint="Whole naira or naira.kobo; stored as kobo">
        <input id={id("price")} name="priceNaira" required inputMode="decimal" pattern="^\d+(\.\d{1,2})?$" defaultValue={item ? (Number(item.priceKobo) / 100).toString() : ""} className={inputClass} />
      </Field>
      <Field label="Prep minutes per batch" htmlFor={id("prep")}>
        <input id={id("prep")} name="prepMinutes" type="number" min={1} max={480} required defaultValue={item?.prepMinutes ?? 15} className={inputClass} />
      </Field>
      <Field label="Portions per batch" htmlFor={id("batch")}>
        <input id={id("batch")} name="batchCapacity" type="number" min={1} max={1000} required defaultValue={item?.batchCapacity ?? 10} className={inputClass} />
      </Field>
      <Field label="Station" htmlFor={id("station")} hint="Any station if blank">
        <select id={id("station")} name="stationId" defaultValue={item?.stationId ?? ""} className={inputClass}>
          <option value="">Any station</option>
          {stations.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Description" htmlFor={id("desc")} className="sm:col-span-2">
        <textarea id={id("desc")} name="description" rows={2} maxLength={500} defaultValue={item?.description} className={textareaClass} />
      </Field>
      <Field label="Allergen note" htmlFor={id("allergen")} hint="Shown as vendor-entered and unverified" className="sm:col-span-2">
        <input id={id("allergen")} name="allergenNote" maxLength={300} defaultValue={item?.allergenNote} className={inputClass} />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={item?.active ?? true} className="accent-primary" /> Available for ordering
      </label>
    </div>
  );
}

export default async function MenuPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const { m } = await vendorPage("/vendor/menu", MANAGERS);
  const vendor = await getVendorAdmin(m.vendorId);
  const items = vendor?.items ?? [];
  const stations = vendor?.stations.filter((s) => s.active) ?? [];
  return (
    <div>
      <PageHeader title="Menu" lead="Changing a price or name bumps the item's version; carts holding the old version are re-quoted on reservation, never silently charged the new price. Existing orders keep their snapshot." />
      <Flash ok={sp.ok} error={sp.error} />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          {items.length === 0 && <EmptyState title="No menu items yet" body="Add your first meal on the right." />}
          {items.map((item) => (
            <Card key={item.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">
                    {item.name} <span className="text-xs font-normal text-muted">v{item.version}</span>
                  </p>
                  <p className="text-sm text-muted">
                    {item.category} · <Money kobo={item.priceKobo} /> · {item.prepMinutes} min / {item.batchCapacity} per batch
                  </p>
                </div>
                <Badge tone={item.active ? "success" : "neutral"}>{item.active ? "Available" : "Hidden"}</Badge>
              </div>
              <details className="mt-3">
                <summary className="cursor-pointer text-sm text-primary underline">Edit</summary>
                <form action={updateMenuItemAction} className="mt-3 space-y-3">
                  <input type="hidden" name="vendorId" value={m.vendorId} />
                  <input type="hidden" name="itemId" value={item.id} />
                  <input type="hidden" name="version" value={item.version} />
                  <ItemFields item={item} stations={stations} idPrefix={`i-${item.id.slice(0, 8)}`} />
                  <div className="flex gap-2">
                    <Button type="submit" size="sm">
                      Save changes
                    </Button>
                  </div>
                </form>
                <form action={archiveMenuItemAction} className="mt-2">
                  <input type="hidden" name="vendorId" value={m.vendorId} />
                  <input type="hidden" name="itemId" value={item.id} />
                  <button type="submit" className="text-sm text-danger underline">
                    Archive this item
                  </button>
                </form>
              </details>
            </Card>
          ))}
        </div>
        <Card className="p-5 lg:sticky lg:top-6 lg:self-start">
          <h2 className="font-semibold">Add a meal</h2>
          <form action={createMenuItemAction} className="mt-3 space-y-3">
            <input type="hidden" name="vendorId" value={m.vendorId} />
            <ItemFields stations={stations} idPrefix="new" />
            <Button type="submit">Add to menu</Button>
          </form>
          <p className="mt-3 text-xs text-muted">New items get a portion budget on each future service day only when that day is created; add budgets for existing days under Service days.</p>
        </Card>
      </div>
    </div>
  );
}
