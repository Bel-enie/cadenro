import type { Metadata } from "next";
import { EventRequestForm } from "@/components/events/event-request-form";
import { EmptyState, PageHeader } from "@/components/ui";
import { requireContext } from "@/lib/session";
import { localDateWAT, requestTime } from "@/lib/time";
import { eventKitchens } from "@/modules/events";

export const metadata: Metadata = { title: "New event enquiry" };

export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ vendor?: string }> }) {
  const { vendor } = await searchParams;
  await requireContext(`/app/events/new${vendor ? `?vendor=${encodeURIComponent(vendor)}` : ""}`);
  const kitchens = await eventKitchens();
  const now = requestTime();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Events & catering" title="Ask a kitchen to cater your event" lead="The kitchen replies in a conversation here and sends a quotation you can accept and pay." />
      {kitchens.length === 0 ? (
        <EmptyState title="No kitchens are taking enquiries" body="Check back later." />
      ) : (
        <EventRequestForm kitchens={kitchens} initialSlug={vendor} today={localDateWAT(new Date(now))} latest={localDateWAT(new Date(now + 90 * 86_400_000))} />
      )}
    </div>
  );
}
