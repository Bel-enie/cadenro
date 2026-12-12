import type { Metadata } from "next";
import Link from "next/link";
import { Banknote, CalendarCheck, Hourglass, MessageSquareReply } from "lucide-react";
import { AutoRefresh } from "@/components/auto-refresh";
import { EventStatusBadge } from "@/components/events/event-views";
import { EmptyState } from "@/components/ui";
import { Kpi, KPI_TONES } from "@/components/vendor/kpi";
import { MANAGERS } from "@/lib/auth";
import { formatNaira } from "@/lib/money";
import { formatDateWAT } from "@/lib/time";
import { vendorPage } from "@/lib/vendor-page";
import { listVendorEvents } from "@/modules/events";

export const metadata: Metadata = { title: "Events & catering" };

export default async function VendorEventsPage() {
  const { ctx, m } = await vendorPage("/vendor/events", MANAGERS);
  const { items, counts } = await listVendorEvents(ctx.user.id, m.vendorId);
  return (
    <div>
      <AutoRefresh seconds={30} />
      <header>
        <h1 className="font-sans text-[28px] font-bold leading-tight tracking-[-0.025em] sm:text-[32px]">Events & catering</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted">
          Enquiries for occasions. Reply, send a quotation checked against your kitchen&apos;s plan, and the booking joins your orders and planner once Cadenro verifies the
          payment.
        </p>
      </header>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Waiting for you" value={String(counts.needsReply)} hint="New enquiries and change requests" icon={MessageSquareReply} tone={counts.needsReply ? KPI_TONES.primary : KPI_TONES.ink} />
        <Kpi label="With the customer" value={String(counts.awaitingCustomer)} hint="Quoted or paying" icon={Hourglass} tone={KPI_TONES.amber} />
        <Kpi label="Booked ahead" value={String(counts.confirmedUpcoming)} hint="Paid and verified, not yet collected" icon={CalendarCheck} tone={KPI_TONES.green} />
        <Kpi label="Booked value" value={formatNaira(counts.bookedValueKobo)} hint="Verified payments for upcoming events" icon={Banknote} tone={KPI_TONES.blue} />
      </div>
      <section className="mt-8">
        {items.length === 0 ? (
          <EmptyState title="No event enquiries yet" body="When a customer asks you to cater an occasion, the enquiry and the conversation appear here." />
        ) : (
          <ul className="divide-y divide-border rounded-[20px] border border-border bg-surface shadow-card">
            {items.map((e) => (
              <li key={e.id}>
                <Link href={`/vendor/events/${e.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm hover:bg-surface-2">
                  <div className="min-w-0">
                    <p className="font-medium">{e.title}</p>
                    <p className="text-muted">
                      {e.customerName} · {formatDateWAT(`${e.eventDate}T12:00:00Z`)} · {e.guestCount} guests
                      {e.liveQuote && ` · ${formatNaira(e.liveQuote.totalKobo)} (v${e.liveQuote.version})`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-muted">{e.reference}</span>
                    <EventStatusBadge status={e.status} viewer="KITCHEN" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
