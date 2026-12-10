import type { Metadata } from "next";
import Link from "next/link";
import { approvePlanAction } from "@/app/vendor/actions";
import { Flash } from "@/components/flash";
import { Badge, Button, Card, EmptyState, Notice, PageHeader, Table, tdClass, thClass, TimeWAT } from "@/components/ui";
import { KITCHEN, MANAGERS } from "@/lib/auth";
import { vendorPage } from "@/lib/vendor-page";
import { getVendorAdmin } from "@/modules/catalog";
import { getPlan } from "@/modules/planning";

export const metadata: Metadata = { title: "Production planner" };

export default async function PlannerPage({ searchParams }: { searchParams: Promise<{ day?: string; ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const { m } = await vendorPage("/vendor/planner", KITCHEN);
  const vendor = await getVendorAdmin(m.vendorId);
  const days = vendor?.days ?? [];
  const day = days.find((d) => d.id === sp.day) ?? days[0];
  const view = day ? await getPlan(m.vendorId, day.id) : null;
  const canApprove = MANAGERS.includes(m.role);
  return (
    <div>
      <PageHeader
        title="Production planner"
        lead="Deterministic: paid demand is grouped into batches and placed as late as feasible on your stations, with a packing buffer before each pickup window. Infeasible portions are listed with the exact shortfall; the planner never moves a student's pickup promise."
        actions={
          days.length > 0 ? (
            <form className="flex items-center gap-2" action="/vendor/planner">
              <label htmlFor="day" className="text-sm text-muted">
                Service day
              </label>
              <select id="day" name="day" defaultValue={day?.id} className="h-9 rounded-control border border-border bg-surface px-2 text-sm">
                {days.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.localDate}
                    {d.serviceEvent ? ` · ${d.serviceEvent}` : ""}
                  </option>
                ))}
              </select>
              <button type="submit" className="h-9 rounded-control border border-border bg-surface px-3 text-sm hover:bg-surface-2">
                Show
              </button>
            </form>
          ) : undefined
        }
      />
      <Flash ok={sp.ok} error={sp.error} />
      {!view || !day ? (
        <EmptyState title="No upcoming service day" body="Create a service day with pickup windows first." action={canApprove ? <Button href="/vendor/service-days">Service days</Button> : undefined} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={view.plan.summary.feasible ? "success" : "warning"}>{view.plan.summary.feasible ? "All paid portions covered" : `${view.plan.summary.atRiskPortions} portion(s) at risk`}</Badge>
            <Badge>{view.plan.summary.paidPortions} paid portions</Badge>
            <Badge>{view.plan.summary.alreadyInProgress} in progress</Badge>
            <Badge>{view.plan.summary.coveredByReadyStock} covered by ready stock</Badge>
            <Badge>{view.plan.summary.plannedPortions} planned</Badge>
            <Badge tone={view.approval.status === "APPROVED" ? "success" : view.approval.status === "STALE" ? "warning" : "neutral"}>
              {view.approval.status === "APPROVED" ? "Approved" : view.approval.status === "STALE" ? "Approval stale (demand changed)" : "Not approved"}
            </Badge>
            <span className="font-mono text-xs text-muted" title="Fingerprint of the planner inputs">
              inputs {view.plan.inputHash.slice(0, 12)} · {view.plan.algorithmVersion}
            </span>
          </div>

          {view.plan.risks.length > 0 && (
            <div className="space-y-2">
              {view.plan.risks.map((r) => (
                <Notice key={r.id} tone="warning" title={`${r.quantity} × ${r.itemName} cannot be ready by ${new Date(r.deadline).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })} WAT`}>
                  <p>{r.reason}</p>
                  <p className="mt-1">
                    {r.earliestPossibleFinish ? (
                      <>
                        Earliest possible finish <TimeWAT iso={new Date(r.earliestPossibleFinish)} />
                        {r.shortfallMinutes ? ` (${r.shortfallMinutes} min short)` : ""}.{" "}
                      </>
                    ) : null}
                    Affected orders: {r.assignments.map((a) => a.orderRef).join(", ")}. Options: add station time, start earlier, or contact the students about an alternative window. The plan does not change their promise for them.
                  </p>
                </Notice>
              ))}
            </div>
          )}

          <Card className="p-0">
            <div className="px-5 pt-5">
              <h2 className="font-semibold">Recommended batches</h2>
              <p className="text-xs text-muted">Latest safe start per batch. Started batches are preserved as they are.</p>
            </div>
            {view.plan.batches.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted">No paid demand to plan for this day.</p>
            ) : (
              <Table className="mt-3 rounded-t-none border-x-0 border-b-0">
                <thead>
                  <tr>
                    <th className={thClass}>Start</th>
                    <th className={thClass}>Done by</th>
                    <th className={thClass}>Deadline</th>
                    <th className={thClass}>Batch</th>
                    <th className={thClass}>Station</th>
                    <th className={thClass}>Status</th>
                    <th className={thClass}>Orders</th>
                  </tr>
                </thead>
                <tbody>
                  {view.plan.batches.map((b) => (
                    <tr key={b.id}>
                      <td className={tdClass}>
                        <TimeWAT iso={new Date(b.startAt)} />
                      </td>
                      <td className={tdClass}>
                        <TimeWAT iso={new Date(b.endAt)} />
                      </td>
                      <td className={tdClass}>
                        <TimeWAT iso={new Date(b.deadline)} />
                      </td>
                      <td className={tdClass}>
                        <span className="font-semibold">{b.quantity}</span> × {b.itemName} <span className="text-xs text-muted">(cap {b.capacity})</span>
                      </td>
                      <td className={tdClass}>{b.stationName}</td>
                      <td className={tdClass}>
                        <Badge tone={b.status === "STARTED" ? "info" : "neutral"}>{b.status.toLowerCase()}</Badge>
                      </td>
                      <td className={tdClass}>
                        <ul className="text-xs">
                          {b.assignments.map((a) => (
                            <li key={a.orderItemId}>
                              <Link href={`/vendor/orders/${a.orderId}`} className="font-mono hover:underline">
                                {a.orderRef}
                              </Link>{" "}
                              ×{a.quantity}
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-5">
              <h2 className="font-semibold">Station load</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {view.plan.stations.map((s) => (
                  <li key={s.stationId}>
                    <div className="flex justify-between">
                      <span>{s.name}</span>
                      <span className="tabular text-muted">
                        {s.busyMinutes} / {s.availableMinutes} min
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-surface-2">
                      <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.min(100, (s.busyMinutes / Math.max(1, s.availableMinutes)) * 100)}%` }} />
                    </div>
                  </li>
                ))}
                {view.plan.stations.length === 0 && <li className="text-muted">No stations with availability on this day. Add one under Settings and recreate the service day.</li>}
              </ul>
            </Card>
            <Card className="p-5">
              <h2 className="font-semibold">Approval</h2>
              <p className="mt-1 text-xs text-muted">Approving records this exact plan (inputs fingerprinted). If paid demand changes, the approval is marked stale rather than silently updated.</p>
              {view.approval.approvedAt && (
                <p className="mt-2 text-sm text-muted">
                  Last approved <TimeWAT iso={view.approval.approvedAt} withDate />
                </p>
              )}
              {canApprove ? (
                <form action={approvePlanAction} className="mt-3 space-y-3">
                  <input type="hidden" name="vendorId" value={m.vendorId} />
                  <input type="hidden" name="serviceDayId" value={day.id} />
                  <input type="hidden" name="inputHash" value={view.plan.inputHash} />
                  {view.plan.risks.length > 0 && (
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" name="acknowledgeRisks" className="mt-1 accent-primary" />
                      <span>I understand {view.plan.summary.atRiskPortions} paid portion(s) are at risk and will contact those students or add capacity.</span>
                    </label>
                  )}
                  <Button type="submit" disabled={view.approval.status === "APPROVED"} variant={view.approval.status === "APPROVED" ? "secondary" : "primary"}>
                    {view.approval.status === "APPROVED" ? "Approved for current inputs" : view.approval.status === "STALE" ? "Re-approve updated plan" : "Approve plan"}
                  </Button>
                </form>
              ) : (
                <p className="mt-3 text-sm text-muted">Owners and managers approve plans.</p>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
