import type { Metadata } from "next";
import Link from "next/link";
import { Button, EmptyState, Money, PageHeader } from "@/components/ui";
import { EventStatusBadge } from "@/components/events/event-views";
import { requireContext } from "@/lib/session";
import { formatDateWAT } from "@/lib/time";
import { listCustomerEvents } from "@/modules/events";

export const metadata: Metadata = { title: "Events & catering" };

export default async function EventsPage() {
  const ctx = await requireContext("/app/events");
  const events = await listCustomerEvents(ctx.user.id);
  return (
    <div>
      <PageHeader
        title="Events & catering"
        lead="Food for an occasion: agree the menu and price with a kitchen, pay through Cadenro, collect with one pickup code."
        actions={<Button href="/app/events/new">New enquiry</Button>}
      />
      {events.length === 0 ? (
        <EmptyState
          title="No event enquiries yet"
          body="Planning a departmental dinner, a hackathon lunch or a birthday? Send a kitchen the date and the number of guests, and talk it through here."
          action={<Button href="/app/events/new">Send an enquiry</Button>}
        />
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-surface">
          {events.map((e) => (
            <li key={e.id}>
              <Link href={`/app/events/${e.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-surface-2">
                <div className="min-w-0">
                  <p className="font-medium">{e.title}</p>
                  <p className="text-muted">
                    {e.vendor.name} · {formatDateWAT(`${e.eventDate}T12:00:00Z`)} · {e.guestCount} guests
                    {e.liveQuote && (
                      <>
                        {" "}
                        · <Money kobo={e.liveQuote.totalKobo} />
                      </>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-muted">{e.reference}</span>
                  <EventStatusBadge status={e.status} viewer="CUSTOMER" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
