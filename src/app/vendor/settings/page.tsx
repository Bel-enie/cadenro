import type { Metadata } from "next";
import { addStaffAction, createStationAction, removeStaffAction, updateSettingsAction } from "@/app/vendor/actions";
import { Flash } from "@/components/flash";
import { Badge, Button, Card, Field, inputClass, Notice, PageHeader, textareaClass } from "@/components/ui";
import { MANAGERS } from "@/lib/auth";
import { vendorPage } from "@/lib/vendor-page";
import { getVendorAdmin } from "@/modules/catalog";

export const metadata: Metadata = { title: "Settings & staff" };

export default async function VendorSettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const { ctx, m } = await vendorPage("/vendor/settings", MANAGERS);
  const v = await getVendorAdmin(m.vendorId);
  if (!v) return null;
  return (
    <div>
      <PageHeader title="Settings & staff" lead="Storefront details, operational timings, publishing, kitchen stations and who can do what." />
      <Flash ok={sp.ok} error={sp.error} />
      {v.status !== "APPROVED" && <Notice tone="warning" className="mb-4">This vendor is {v.status.toLowerCase()}. Publishing takes effect only after an administrator approves the merchant and links a payment account.</Notice>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-semibold">Storefront & operations</h2>
          <form action={updateSettingsAction} className="mt-3 space-y-3">
            <input type="hidden" name="vendorId" value={m.vendorId} />
            <Field label="Name" htmlFor="name">
              <input id="name" name="name" required maxLength={80} defaultValue={v.name} className={inputClass} />
            </Field>
            <Field label="Location" htmlFor="locationText">
              <input id="locationText" name="locationText" required maxLength={200} defaultValue={v.locationText} className={inputClass} />
            </Field>
            <Field label="Description" htmlFor="description">
              <textarea id="description" name="description" rows={3} maxLength={600} defaultValue={v.description} className={textareaClass} />
            </Field>
            <Field label="Pickup instructions" htmlFor="pickupInstructions" hint="Shown on the storefront and on every order">
              <textarea id="pickupInstructions" name="pickupInstructions" rows={2} maxLength={600} defaultValue={v.pickupInstructions} className={textareaClass} />
            </Field>
            <Field label="Cancellation & refund policy" htmlFor="policyText" hint={`Version ${v.policyVersion}; changing the text records a new version`}>
              <textarea id="policyText" name="policyText" rows={3} maxLength={2000} defaultValue={v.policyText} className={textareaClass} />
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Packing buffer (min)" htmlFor="packingBufferMinutes" hint="Before window start">
                <input id="packingBufferMinutes" name="packingBufferMinutes" type="number" min={0} max={120} defaultValue={v.packingBufferMinutes} className={inputClass} />
              </Field>
              <Field label="Order lead time (min)" htmlFor="minLeadMinutes" hint="Orders close this early">
                <input id="minLeadMinutes" name="minLeadMinutes" type="number" min={0} max={1440} defaultValue={v.minLeadMinutes} className={inputClass} />
              </Field>
              <Field label="Grace after window (min)" htmlFor="graceMinutes" hint="Then no-show">
                <input id="graceMinutes" name="graceMinutes" type="number" min={0} max={240} defaultValue={v.graceMinutes} className={inputClass} />
              </Field>
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" name="published" defaultChecked={v.published} className="accent-primary" /> Published in the marketplace
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" name="salesPaused" defaultChecked={v.salesPaused} className="accent-primary" /> Pause new orders
              </label>
            </div>
            <Button type="submit">Save settings</Button>
          </form>
        </Card>
        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="font-semibold">Kitchen stations</h2>
            <p className="text-xs text-muted">Parallel lanes for the planner. Availability is set per service day when the day is created.</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {v.stations.map((s) => (
                <li key={s.id}>
                  <Badge tone={s.active ? "neutral" : "warning"}>{s.name}</Badge>
                </li>
              ))}
            </ul>
            <form action={createStationAction} className="mt-3 flex gap-2">
              <input type="hidden" name="vendorId" value={m.vendorId} />
              <input name="name" required maxLength={60} placeholder="e.g. Grill 2" aria-label="Station name" className={inputClass} />
              <Button type="submit" variant="secondary" className="shrink-0">
                Add station
              </Button>
            </form>
          </Card>
          <Card className="p-5">
            <h2 className="font-semibold">Staff & roles</h2>
            <ul className="mt-3 divide-y divide-border text-sm">
              {v.staff.map((s) => (
                <li key={s.userId} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <p className="font-medium">{s.displayName}</p>
                    <p className="text-xs text-muted">{s.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={s.role === "OWNER" ? "info" : "neutral"}>{s.role.toLowerCase()}</Badge>
                    {s.role !== "OWNER" && s.userId !== ctx.user.id && (
                      <form action={removeStaffAction}>
                        <input type="hidden" name="vendorId" value={m.vendorId} />
                        <input type="hidden" name="userId" value={s.userId} />
                        <button type="submit" className="text-xs text-danger underline">
                          Remove
                        </button>
                      </form>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <form action={addStaffAction} className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
              <input type="hidden" name="vendorId" value={m.vendorId} />
              <input name="email" type="email" required placeholder="staff@example.com" aria-label="Staff email" className={inputClass} />
              <select name="role" aria-label="Role" className={inputClass}>
                <option value="KITCHEN">Kitchen</option>
                <option value="PICKUP">Pickup</option>
                <option value="MANAGER">Manager</option>
              </select>
              <Button type="submit" variant="secondary">
                Add
              </Button>
            </form>
            <p className="mt-3 text-xs text-muted">The person must already have a Cadenro account. Kitchen: board and planner. Pickup: scanner. Manager: everything except removing the owner.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
