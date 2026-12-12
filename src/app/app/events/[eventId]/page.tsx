import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomerEventView } from "@/components/events/event-views";
import { PageHeader } from "@/components/ui";
import { requireContext } from "@/lib/session";
import { formatDateWAT } from "@/lib/time";
import { getEventForCustomer } from "@/modules/events";

export const metadata: Metadata = { title: "Event" };

export default async function EventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const ctx = await requireContext(`/app/events/${eventId}`);
  const detail = await getEventForCustomer(ctx.user.id, eventId);
  if (!detail) notFound();
  return (
    <div>
      <p className="mb-2 text-sm">
        <Link href="/app/events" className="text-muted hover:text-ink">
          ← Events & catering
        </Link>
      </p>
      <PageHeader
        eyebrow={detail.reference}
        title={detail.title}
        lead={`${detail.vendor.name} · ${formatDateWAT(`${detail.eventDate}T12:00:00Z`)} · ${detail.guestCount} guests`}
      />
      <CustomerEventView initial={detail} />
    </div>
  );
}
