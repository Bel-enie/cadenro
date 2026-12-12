import { one, q, type Tx } from "@/lib/db";
import { formatNaira } from "@/lib/money";
import { formatDateWAT, formatWindowWAT } from "@/lib/time";

/**
 * A line from Cadenro in an event conversation (quotation sent, accepted, payment confirmed, …).
 * It never touches the enquiry row itself, so it can be written from any transaction without lock-order risk;
 * callers that hold the enquiry lock update its activity time themselves.
 */
export async function addSystemMessage(tx: Tx, requestId: string, body: string, quoteId?: string): Promise<void> {
  await q("insert into event_messages (request_id, author_side, body, quote_id) values ($1, 'SYSTEM', $2, $3)", [requestId, body.slice(0, 1000), quoteId ?? null], tx);
}

/**
 * Called by the outbox handler, after the payment or kitchen transaction has committed: tells both sides in the
 * conversation what happened to an event order. Meal orders are ignored.
 */
export async function noteEventOrderProgress(tx: Tx, orderId: string, eventType: string, payload: Record<string, unknown>): Promise<void> {
  const o = await one<{ event_request_id: string | null; public_reference: string; total_kobo: string; promised_start: Date; promised_end: Date }>(
    "select event_request_id, public_reference, total_kobo, promised_start, promised_end from orders where id = $1",
    [orderId],
    tx,
  );
  if (!o?.event_request_id) return;
  const when = `${formatDateWAT(o.promised_start)}, ${formatWindowWAT(o.promised_start, o.promised_end)}`;
  let body: string | null = null;
  if (eventType === "order.paid") {
    body =
      payload.outcome === "VERIFIED_EXCEPTION"
        ? `Payment of ${formatNaira(o.total_kobo)} verified with Novac for ${o.public_reference}, but it arrived after the hold lapsed and the kitchen can no longer fit the event at that time. A case is open for an alternative or a refund.`
        : `Payment of ${formatNaira(o.total_kobo)} verified with Novac. Booking ${o.public_reference} is confirmed for collection on ${when}.`;
  } else if (eventType === "order.ready") {
    body = `${o.public_reference} is ready for collection. Show the pickup code from the order page at the counter.`;
  } else if (eventType === "order.collected") {
    body = `${o.public_reference} was handed over.`;
  }
  if (!body) return;
  await addSystemMessage(tx, o.event_request_id, body);
  await q("update event_requests set last_activity_at = now() where id = $1", [o.event_request_id], tx);
}
