"use client";

import { useMemo, useState } from "react";
import { plan, type PlannerSnapshot } from "@/modules/planning/planner";
import { Badge } from "@/components/ui";

/**
 * Interactive planner preview. Every number is computed in the browser by the same deterministic planner
 * the vendor workspace uses. The scenario is illustrative, not real orders.
 */

const DAY = "2026-12-11";
const t = (hhmm: string) => new Date(`${DAY}T${hhmm}:00+01:00`).getTime();
const fmt = (ms: number) =>
  new Date(ms).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  });

export function PlannerPlayground() {
  const [portions, setPortions] = useState(24);
  const [batch, setBatch] = useState(12);
  const [prep, setPrep] = useState(15);
  const [stations, setStations] = useState(1);
  const [nowMin, setNowMin] = useState(30); // minutes after 11:00

  const result = useMemo(() => {
    const now = t("11:00") + nowMin * 60_000;
    const lines = [] as PlannerSnapshot["lines"];
    let remaining = portions;
    let i = 0;
    while (remaining > 0) {
      const qty = Math.min(remaining, [4, 3, 5, 2, 6][i % 5]!);
      lines.push({
        orderItemId: `l${i}`,
        orderId: `o${i}`,
        orderRef: `CDN-PLAN-${String(i + 1).padStart(2, "0")}`,
        itemId: "rice",
        quantity: qty,
        dueAt: t("12:15"),
        createdAt: i,
      });
      remaining -= qty;
      i++;
    }
    const snapshot: PlannerSnapshot = {
      now,
      packingBufferMinutes: 5,
      items: [
        {
          itemId: "rice",
          name: "Jollof rice",
          prepMinutes: prep,
          batchCapacity: batch,
          stationId: null,
        },
      ],
      stations: Array.from({ length: stations }, (_, k) => ({
        id: `s${k + 1}`,
        name: `Stove ${k + 1}`,
        availability: [{ start: t("11:00"), end: t("14:00") }],
      })),
      lines,
      startedBatches: [],
      readyStock: [],
    };
    return { plan: plan(snapshot), now };
  }, [portions, batch, prep, stations, nowMin]);

  const { plan: p, now } = result;

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <form
        className="space-y-5 rounded-card border border-border bg-surface p-5"
        aria-label="Planner inputs"
        onSubmit={(e) => e.preventDefault()}
      >
        <Control
          label="Paid portions due 12:15"
          value={portions}
          min={1}
          max={60}
          onChange={setPortions}
        />
        <Control
          label="Portions per batch"
          value={batch}
          min={1}
          max={30}
          onChange={setBatch}
        />
        <Control
          label="Minutes per batch"
          value={prep}
          min={5}
          max={40}
          step={5}
          onChange={setPrep}
        />
        <Control
          label="Kitchen stations"
          value={stations}
          min={1}
          max={3}
          onChange={setStations}
        />
        <Control
          label={`Time now: ${fmt(now)}`}
          value={nowMin}
          min={0}
          max={75}
          step={5}
          onChange={setNowMin}
          hideValue
        />
        <p className="text-xs text-muted">
          Packing buffer 5 min, so every batch must finish by 12:10.
          Illustrative scenario; computed live by the planner in your browser.
        </p>
      </form>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={p.summary.feasible ? "success" : "warning"}>
            {p.summary.feasible
              ? "All paid portions covered"
              : `${p.summary.atRiskPortions} ${p.summary.atRiskPortions === 1 ? "portion" : "portions"} at risk`}
          </Badge>
          <Badge tone="neutral">
            {p.batches.length} batch{p.batches.length === 1 ? "" : "es"}
          </Badge>
          <Badge tone="neutral">{p.summary.plannedPortions} planned</Badge>
        </div>
        <ol className="space-y-2" aria-label="Recommended batches">
          {p.batches.map((b) => (
            <li
              key={b.id}
              className="flex items-center justify-between gap-3 rounded-control border border-border bg-surface px-4 py-3 text-sm"
            >
              <div>
                <p className="font-medium">
                  {b.quantity} × {b.itemName} on {b.stationName}
                </p>
                <p className="text-muted">
                  Start {fmt(b.startAt)}, done {fmt(b.endAt)}; deadline{" "}
                  {fmt(b.deadline)}
                </p>
              </div>
              <span className="text-xs text-muted">
                {b.assignments.length} order
                {b.assignments.length === 1 ? "" : "s"}
              </span>
            </li>
          ))}
          {p.batches.length === 0 && (
            <li className="rounded-control border border-dashed border-border px-4 py-3 text-sm text-muted">
              No batch can be placed.
            </li>
          )}
        </ol>
        {p.risks.map((r) => (
          <div
            key={r.id}
            role="alert"
            className="rounded-card border border-warning/30 bg-warning-bg p-4 text-sm text-warning"
          >
            <p className="font-semibold">
              {r.quantity} {r.quantity === 1 ? "portion" : "portions"} cannot be ready by {fmt(r.deadline)}
            </p>
            <p className="mt-1">{r.reason}</p>
            {r.earliestPossibleFinish && (
              <p className="mt-1">
                In this plan it finishes at {fmt(r.earliestPossibleFinish)}
                {r.shortfallMinutes
                  ? `, ${r.shortfallMinutes} min after the cooking deadline`
                  : ""}
                . The planner does not move the student&apos;s pickup promise;
                the kitchen decides what to offer.
              </p>
            )}
          </div>
        ))}
        <div className="grid gap-2 sm:grid-cols-3">
          {p.stations.map((s) => (
            <div
              key={s.stationId}
              className="rounded-control border border-border bg-surface px-4 py-3 text-sm"
            >
              <p className="font-medium">{s.name}</p>
              <p className="text-muted">
                {s.busyMinutes} of {s.availableMinutes} min used
              </p>
              <div className="mt-2 h-1.5 rounded-full bg-surface-2">
                <div
                  className="h-1.5 rounded-full bg-primary"
                  style={{
                    width: `${Math.min(100, (s.busyMinutes / Math.max(1, s.availableMinutes)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Control({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  hideValue,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  hideValue?: boolean;
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        {!hideValue && <span className="tabular text-muted">{value}</span>}
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-primary"
      />
    </div>
  );
}
