import { after } from "next/server";
import { one, q, withTx, type Tx } from "@/lib/db";
import { flagNoShows } from "@/modules/fulfilment";
import { noteEventOrderProgress } from "@/modules/events/messages";
import { notifyVendorRoles } from "@/modules/notifications";
import { pollPendingAttempts } from "@/modules/payments/verify";
import { expireDueHolds } from "@/modules/reservations";
import { formatWindowWAT } from "@/lib/time";

/**
 * Durable background work (TRD §12). Every job is idempotent and safe to run concurrently from several
 * instances. Correctness never depends on a job running at an exact time: expiry and redemption are checked
 * against the database clock and state at the moment of each transaction.
 */

export interface OutboxEvent {
  id: string;
  aggregate_type: string;
  aggregate_id: string;
  event_type: string;
  payload: Record<string, unknown>;
  attempts: number;
}

export const OUTBOX_MAX_ATTEMPTS = 8;
const LEASE_SECONDS = 60;

/** Test hook: inject a failure into the next N handler invocations. */
let failNextHandlers = 0;
export function failNextOutboxHandlers(n: number): void {
  failNextHandlers = n;
}

async function handle(tx: Tx, e: OutboxEvent): Promise<void> {
  if (failNextHandlers > 0) {
    failNextHandlers--;
    throw new Error("simulated handler crash");
  }
  const vendorId = typeof e.payload.vendorId === "string" ? e.payload.vendorId : null;
  if (e.aggregate_type !== "order" || !vendorId) return;
  await noteEventOrderProgress(tx, e.aggregate_id, e.event_type, e.payload);
  const order = await one<{ public_reference: string; promised_start: Date; promised_end: Date; total_kobo: string }>(
    "select public_reference, promised_start, promised_end, total_kobo from orders where id = $1",
    [e.aggregate_id],
    tx,
  );
  if (!order) return;
  const window = formatWindowWAT(order.promised_start, order.promised_end);
  switch (e.event_type) {
    case "order.paid":
      await notifyVendorRoles(tx, vendorId, ["OWNER", "MANAGER", "KITCHEN"], {
        type: "vendor.order_paid",
        orderId: e.aggregate_id,
        title: `New paid order ${order.public_reference}`,
        body: `Confirmed for ${window}. The planner has been updated.`,
        link: `/vendor/orders?focus=${e.aggregate_id}`,
        dedupePrefix: `notif:${e.aggregate_id}:vendor_paid`,
      });
      break;
    case "order.allocation_exception":
      await notifyVendorRoles(tx, vendorId, ["OWNER", "MANAGER"], {
        type: "vendor.paid_unallocated",
        orderId: e.aggregate_id,
        title: `Paid order ${order.public_reference} has no pickup slot`,
        body: `Payment arrived after the ${window} window filled. Open the case to offer an alternative or refund.`,
        link: `/vendor/transactions`,
        dedupePrefix: `notif:${e.aggregate_id}:vendor_exception`,
      });
      break;
    case "order.payment_mismatch":
    case "order.excess_payment":
      await notifyVendorRoles(tx, vendorId, ["OWNER", "MANAGER"], {
        type: "vendor.payment_case",
        orderId: e.aggregate_id,
        title: `Payment needs review on ${order.public_reference}`,
        body: e.event_type === "order.excess_payment" ? "A second verified payment arrived for a paid order." : "A verified amount does not match the quoted total.",
        link: `/vendor/transactions`,
        dedupePrefix: `notif:${e.aggregate_id}:vendor_${e.event_type}:${String(e.payload.attemptId ?? "")}`,
      });
      break;
    default:
      // Events with no side effects beyond the originating transaction (held, ready, collected, …) are acknowledged.
      break;
  }
}

/** Claims a batch with FOR UPDATE SKIP LOCKED, processes each in its own transaction, retries with backoff. */
export async function dispatchOutbox(limit = 25): Promise<{ processed: number; failed: number; dead: number }> {
  const claimed = await q<OutboxEvent>(
    `update outbox_events set lease_until = now() + make_interval(secs => $2), attempts = attempts + 1
      where id in (
        select id from outbox_events
         where state = 'PENDING' and available_at <= now() and (lease_until is null or lease_until < now())
         order by created_at limit $1 for update skip locked)
      returning id, aggregate_type, aggregate_id, event_type, payload, attempts`,
    [limit, LEASE_SECONDS],
  );
  let processed = 0;
  let failed = 0;
  let dead = 0;
  for (const e of claimed) {
    try {
      await withTx(async (tx) => {
        await handle(tx, e);
        await q("update outbox_events set state = 'DONE', processed_at = now(), lease_until = null where id = $1", [e.id], tx);
      });
      processed++;
    } catch (err) {
      const message = (err as Error).message.slice(0, 500);
      if (e.attempts >= OUTBOX_MAX_ATTEMPTS) {
        await q("update outbox_events set state = 'DEAD', last_error = $2, lease_until = null where id = $1", [e.id, message]);
        dead++;
      } else {
        const backoff = Math.min(3600, 5 * 2 ** e.attempts) + Math.floor(Math.random() * 5);
        await q("update outbox_events set available_at = now() + make_interval(secs => $2), last_error = $3, lease_until = null where id = $1", [e.id, backoff, message]);
        failed++;
      }
    }
  }
  return { processed, failed, dead };
}

export interface JobRunSummary {
  ranAt: string;
  expiredHolds: number;
  pollsChecked: number;
  outbox: { processed: number; failed: number; dead: number };
  noShows: number;
}

export async function runJobsOnce(opts: { pollBudgetMs?: number } = {}): Promise<JobRunSummary> {
  const expiredHolds = await expireDueHolds();
  const pollsChecked = await pollPendingAttempts(25, opts.pollBudgetMs);
  const outbox = await dispatchOutbox();
  const noShows = await flagNoShows();
  return { ranAt: new Date().toISOString(), expiredHolds, pollsChecked, outbox, noShows };
}

const OPPORTUNISTIC_INTERVAL_MS = 20_000;
/** Provider checks in an opportunistic run stop starting after this long; the scheduler run has no such limit. */
const OPPORTUNISTIC_POLL_BUDGET_MS = 10_000;
let lastOpportunisticRun = 0;
let opportunisticRunning = false;

/** The sample-data top-up is checked at most this often per instance (a cheap read when nothing is missing). */
const SAMPLE_REFRESH_INTERVAL_MS = 10 * 60_000;
let lastSampleRefresh = 0;

async function runOpportunistic(): Promise<void> {
  if (opportunisticRunning) return;
  opportunisticRunning = true;
  try {
    await runJobsOnce({ pollBudgetMs: OPPORTUNISTIC_POLL_BUDGET_MS });
    if (Date.now() - lastSampleRefresh > SAMPLE_REFRESH_INTERVAL_MS) {
      lastSampleRefresh = Date.now();
      const { refreshSampleData } = await import("@/modules/demo/refresh");
      const r = await refreshSampleData();
      if (r.ran) console.log(`[jobs:sample-refresh] ${r.fixtureDate}: ${r.daysAdded} day(s), ${r.fixtureOrders} fixture order(s)`);
    }
  } catch (err) {
    console.error("[jobs:opportunistic]", err instanceof Error ? err.message : err);
  } finally {
    opportunisticRunning = false;
  }
}

/**
 * Serverless fallback (TRD §12 "poll fallback"): hosts without a resident process only get the scheduler
 * cron, which on free tiers may run once a day. Hot read paths (order polling, notification polling, the
 * kitchen queue) call this so holds expire and notifications dispatch while anyone is using the app.
 *
 * The run is scheduled with `after()`, so it happens once the response has been sent: a page never waits for
 * payment-provider calls, and the next read sees the results. Outside a request (scripts, tests) it runs inline.
 * Throttled per instance; every job is idempotent, so overlapping instances are safe. Never throws.
 */
export async function maybeRunJobs(): Promise<void> {
  const now = Date.now();
  if (now - lastOpportunisticRun < OPPORTUNISTIC_INTERVAL_MS) return;
  lastOpportunisticRun = now;
  try {
    after(runOpportunistic);
  } catch {
    await runOpportunistic();
  }
}
