import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { KitchenEventView } from "@/components/events/event-views";
import { MANAGERS } from "@/lib/auth";
import { formatDateWAT } from "@/lib/time";
import { vendorPage } from "@/lib/vendor-page";
import { getEventForVendor, quotableMenu, quotableWindows } from "@/modules/events";

export const metadata: Metadata = { title: "Event enquiry" };

export default async function VendorEventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { ctx, m } = await vendorPage(`/vendor/events/${eventId}`, MANAGERS);
  const detail = await getEventForVendor(ctx.user.id, m.vendorId, eventId);
  if (!detail) notFound();
  const [menu, windows] = await Promise.all([quotableMenu(ctx.user.id, m.vendorId), quotableWindows(ctx.user.id, m.vendorId)]);
  return (
    <div>
      <p className="mb-2 text-sm">
        <Link href="/vendor/events" className="text-muted hover:text-ink">
          ← Events & catering
        </Link>
      </p>
      <header className="mb-6">
        <p className="font-mono text-xs text-muted">{detail.reference}</p>
        <h1 className="font-sans text-[28px] font-bold leading-tight tracking-[-0.025em] sm:text-[32px]">{detail.title}</h1>
        <p className="mt-1.5 text-sm text-muted">
          {detail.customerName} · {formatDateWAT(`${detail.eventDate}T12:00:00Z`)} · {detail.guestCount} guests
        </p>
      </header>
      <KitchenEventView initial={detail} vendorId={m.vendorId} menu={menu} windows={windows} />
    </div>
  );
}
