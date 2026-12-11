import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { approvePlanAction } from "@/app/vendor/actions";
import { Flash } from "@/components/flash";
import { SubmitButton } from "@/components/submit-button";
import {
  Badge,
  Button,
  buttonClass,
  Card,
  cn,
  EmptyState,
  PageHeader,
  TimeWAT,
} from "@/components/ui";
import { KITCHEN, MANAGERS } from "@/lib/auth";
import { vendorPage } from "@/lib/vendor-page";
import { getVendorAdmin } from "@/modules/catalog";
import { getPlan } from "@/modules/planning";

export const metadata: Metadata = { title: "Production planner" };

type Row =
  | {
      kind: "batch";
      id: string;
      start: number;
      end: number;
      deadline: number;
      quantity: number;
      item: string;
      station: string;
      status: "STARTED" | "PLANNED";
      capacity: number;
      orders: Array<{
        orderId: string;
        orderRef: string;
        quantity: number;
        key: string;
      }>;
    }
  | {
      kind: "risk";
      id: string;
      start: number;
      end: number;
      deadline: number;
      quantity: number;
      item: string;
      station: string;
      late: number;
      orders: Array<{
        orderId: string;
        orderRef: string;
        quantity: number;
        key: string;
      }>;
    };

export default async function PlannerPage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string; ok?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const { m } = await vendorPage("/vendor/planner", KITCHEN);
  const vendor = await getVendorAdmin(m.vendorId);
  const days = vendor?.days ?? [];
  const day = days.find((d) => d.id === sp.day) ?? days[0];
  const view = day ? await getPlan(m.vendorId, day.id) : null;
  const canApprove = MANAGERS.includes(m.role);

  const plan = view?.plan;
  // One operational schedule, by actual start time: batches that fit, and at-risk batches at the slot this plan
  // can offer them (marked late). Unschedulable risks are listed separately below.
  const rows: Row[] = plan
    ? [
        ...plan.batches.map<Row>((b) => ({
          kind: "batch",
          id: b.id,
          start: b.startAt,
          end: b.endAt,
          deadline: b.deadline,
          quantity: b.quantity,
          item: b.itemName,
          station: b.stationName,
          status: b.status,
          capacity: b.capacity,
          orders: b.assignments.map((a) => ({ ...a, key: a.orderItemId })),
        })),
        ...plan.risks
          .filter(
            (r) =>
              r.proposedStartAt !== null && r.earliestPossibleFinish !== null,
          )
          .map<Row>((r) => ({
            kind: "risk",
            id: r.id,
            start: r.proposedStartAt!,
            end: r.earliestPossibleFinish!,
            deadline: r.deadline,
            quantity: r.quantity,
            item: r.itemName,
            station: r.proposedStationName ?? "",
            late: r.shortfallMinutes ?? 0,
            orders: r.assignments.map((a) => ({ ...a, key: a.orderItemId })),
          })),
      ].sort(
        (a, b) =>
          a.start - b.start ||
          (a.kind === b.kind ? 0 : a.kind === "batch" ? -1 : 1),
      )
    : [];
  const unscheduled =
    plan?.risks.filter((r) => r.proposedStartAt === null) ?? [];
  const covered = plan
    ? plan.summary.paidPortions - plan.summary.atRiskPortions
    : 0;

  return (
    <div>
      <PageHeader
        title="Production plan"
        lead="Paid orders grouped into batches and scheduled on your stations so each finishes before its pickup window, with packing time. The plan never moves a student's pickup time."
        actions={
          days.length > 0 ? (
            <form className="flex items-center gap-2" action="/vendor/planner">
              <label htmlFor="day" className="text-sm text-muted">
                Service day
              </label>
              <select
                id="day"
                name="day"
                defaultValue={day?.id}
                className="h-9 rounded-control border border-border bg-surface px-2 text-sm"
              >
                {days.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.localDate}
                    {d.serviceEvent ? ` · ${d.serviceEvent}` : ""}
                  </option>
                ))}
              </select>
              <button type="submit" className={buttonClass("secondary", "sm")}>
                Show
              </button>
            </form>
          ) : undefined
        }
      />
      <Flash ok={sp.ok} error={sp.error} />
      {!view || !day || !plan ? (
        <EmptyState
          title="No upcoming service day"
          body="Create a service day with pickup windows first."
          action={
            canApprove ? (
              <Button href="/vendor/service-days">Pickup times</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          <Card
            className={cn(
              "flex flex-wrap items-center gap-x-6 gap-y-3 p-5",
              !plan.summary.feasible && "border-danger/25",
            )}
          >
            <div className="flex items-center gap-3">
              {plan.summary.feasible ? (
                <CheckCircle2 aria-hidden className="size-7 text-success" />
              ) : (
                <AlertTriangle aria-hidden className="size-7 text-danger" />
              )}
              <div>
                <p className="text-lg font-semibold">
                  {plan.summary.feasible
                    ? `All ${plan.summary.paidPortions} paid portions covered`
                    : `${plan.summary.atRiskPortions} of ${plan.summary.paidPortions} paid portions at risk`}
                </p>
                <p className="text-sm text-muted">
                  {covered} on time · {plan.summary.alreadyInProgress} already
                  cooking · {plan.summary.coveredByReadyStock} from ready stock
                </p>
              </div>
            </div>
            <Badge
              tone={
                view.approval.status === "APPROVED"
                  ? "success"
                  : view.approval.status === "STALE"
                    ? "warning"
                    : "neutral"
              }
              className="ml-auto"
            >
              {view.approval.status === "APPROVED"
                ? "Approved"
                : view.approval.status === "STALE"
                  ? "Approval out of date"
                  : "Not approved yet"}
            </Badge>
          </Card>

          <Card className="p-0">
            <div className="px-5 pt-5">
              <h2 className="font-semibold">Schedule</h2>
              <p className="text-xs text-muted">
                In start-time order. Each batch starts as late as it safely can,
                so food is fresh at pickup.
              </p>
            </div>
            {rows.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted">
                Nothing left to cook for this day.
              </p>
            ) : (
              <ol className="mt-3 divide-y divide-border border-t border-border">
                {rows.map((r) => (
                  <li
                    key={r.id}
                    className={cn(
                      "grid gap-3 px-5 py-4 sm:grid-cols-[88px_1fr_auto] sm:items-start",
                      r.kind === "risk" && "bg-danger-bg/60",
                    )}
                  >
                    <div className="flex items-baseline gap-2 sm:block">
                      <p className="text-lg font-semibold tabular">
                        <TimeWAT iso={new Date(r.start)} />
                      </p>
                      <p className="text-xs text-muted">
                        to <TimeWAT iso={new Date(r.end)} />
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {r.quantity} × {r.item}
                      </p>
                      <p className="text-sm text-muted">
                        {r.station} · ready by{" "}
                        <TimeWAT iso={new Date(r.deadline)} />
                        {r.kind === "batch" && (
                          <span className="text-faint">
                            {" "}
                            · batch size up to {r.capacity}
                          </span>
                        )}
                      </p>
                      {r.kind === "risk" && (
                        <p className="mt-1 text-sm font-medium text-danger">
                          At risk: in this plan it finishes {r.late} min after
                          the cooking deadline.
                        </p>
                      )}
                      <details className="mt-1 text-xs">
                        <summary className="cursor-pointer text-muted hover:text-ink">
                          {r.orders.length} order
                          {r.orders.length === 1 ? "" : "s"}
                        </summary>
                        <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                          {r.orders.map((a) => (
                            <li key={a.key}>
                              <Link
                                href={`/vendor/orders/${a.orderId}`}
                                className="font-mono hover:underline"
                              >
                                {a.orderRef}
                              </Link>{" "}
                              ×{a.quantity}
                            </li>
                          ))}
                        </ul>
                      </details>
                    </div>
                    <div>
                      {r.kind === "batch" ? (
                        <Badge
                          tone={r.status === "STARTED" ? "info" : "neutral"}
                        >
                          {r.status === "STARTED" ? "Cooking" : "Planned"}
                        </Badge>
                      ) : (
                        <Badge tone="danger">Late</Badge>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          {(plan.risks.length > 0 || unscheduled.length > 0) && (
            <Card className="border-danger/25 p-5">
              <h2 className="font-semibold">What you can do about the risk</h2>
              <ul className="mt-2 space-y-2 text-sm">
                {plan.risks.map((r) => (
                  <li key={r.id}>
                    <span className="font-medium">
                      {r.quantity} × {r.itemName}:
                    </span>{" "}
                    <span className="text-muted">{r.reason}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-muted">
                Add station time (Settings), start earlier, or contact the
                affected students about another pickup time. The plan does not
                change their pickup for them.
              </p>
            </Card>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-5">
              <h2 className="font-semibold">Station load</h2>
              <ul className="mt-3 space-y-2.5 text-sm">
                {plan.stations.map((s) => (
                  <li key={s.stationId}>
                    <div className="flex justify-between">
                      <span>{s.name}</span>
                      <span className="tabular text-muted">
                        {s.busyMinutes} of {s.availableMinutes} min
                      </span>
                    </div>
                    <div
                      className="relative mt-1 h-2 overflow-hidden rounded-full bg-surface-2"
                      aria-hidden
                    >
                      <div
                        className="absolute inset-0 origin-left rounded-full bg-primary transition-transform duration-500 ease-out-soft"
                        style={{
                          transform: `scaleX(${Math.min(1, s.busyMinutes / Math.max(1, s.availableMinutes))})`,
                        }}
                      />
                    </div>
                  </li>
                ))}
                {plan.stations.length === 0 && (
                  <li className="text-muted">
                    No stations with availability on this day. Add one under
                    Settings and recreate the service day.
                  </li>
                )}
              </ul>
            </Card>
            <Card className="p-5">
              <h2 className="font-semibold">Approval</h2>
              <p className="mt-1 text-xs text-muted">
                Approving records this exact plan. If paid demand changes, the
                approval is marked out of date rather than silently updated.
              </p>
              {view.approval.approvedAt && (
                <p className="mt-2 text-sm text-muted">
                  Last approved{" "}
                  <TimeWAT iso={view.approval.approvedAt} withDate />
                </p>
              )}
              {canApprove ? (
                <form action={approvePlanAction} className="mt-3 space-y-3">
                  <input type="hidden" name="vendorId" value={m.vendorId} />
                  <input type="hidden" name="serviceDayId" value={day.id} />
                  <input
                    type="hidden"
                    name="inputHash"
                    value={plan.inputHash}
                  />
                  {plan.risks.length > 0 && (
                    <label className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        name="acknowledgeRisks"
                        className="mt-1 accent-primary"
                      />
                      <span>
                        I understand {plan.summary.atRiskPortions} paid{" "}
                        {plan.summary.atRiskPortions === 1 ? "portion is" : "portions are"} at risk and will contact those students
                        or add capacity.
                      </span>
                    </label>
                  )}
                  {view.approval.status === "APPROVED" ? (
                    <Button type="submit" disabled variant="secondary">
                      Approved for current orders
                    </Button>
                  ) : (
                    <SubmitButton
                      className={buttonClass("primary")}
                      pendingLabel="Approving…"
                    >
                      {view.approval.status === "STALE"
                        ? "Re-approve updated plan"
                        : "Approve plan"}
                    </SubmitButton>
                  )}
                </form>
              ) : (
                <p className="mt-3 text-sm text-muted">
                  Owners and managers approve plans.
                </p>
              )}
            </Card>
          </div>

          <details className="rounded-card border border-border bg-surface p-5 text-sm">
            <summary className="cursor-pointer font-semibold">
              Advanced details
            </summary>
            <dl className="mt-3 grid gap-2 sm:grid-cols-[180px_1fr]">
              <dt className="text-muted">Method</dt>
              <dd>
                Deterministic heuristic, earliest deadline first: on-time
                batches are packed first, late work gets the earliest station
                time left, then on-time batches slide as late as they safely
                can. It is not a proven optimum; &ldquo;finishes in this
                plan&rdquo; is the finish this schedule offers.
              </dd>
              <dt className="text-muted">Algorithm version</dt>
              <dd className="font-mono text-xs">{plan.algorithmVersion}</dd>
              <dt className="text-muted">Input fingerprint</dt>
              <dd className="font-mono text-xs">{plan.inputHash}</dd>
              <dt className="text-muted">Computed at</dt>
              <dd>
                <TimeWAT iso={new Date(plan.generatedAt)} withDate />
              </dd>
            </dl>
          </details>
        </div>
      )}
    </div>
  );
}
