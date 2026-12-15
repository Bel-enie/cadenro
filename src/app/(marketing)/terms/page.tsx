import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Pilot terms", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Pilot terms</h1>
      <p className="mt-2 text-sm text-muted">Draft for a supervised campus pilot. Last updated 10 December 2026. Written by {BRAND.team}; to be reviewed and agreed with each participating vendor before any real-money sales.</p>

      <h2 className="mt-8 text-xl font-semibold">What {BRAND.name} is</h2>
      <p className="mt-2 text-sm text-muted">A pre-ordering and kitchen coordination tool. Vendors sell food; {BRAND.name} records reservations, verifies payments with the payment provider, plans production and verifies handover. {BRAND.name} does not hold customer funds, run a wallet, deliver food or guarantee any vendor&apos;s product.</p>

      <h2 className="mt-8 text-xl font-semibold">Orders and payment</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
        <li>A reservation holds capacity for a limited time. It becomes an order only when the payment is verified by our server with the provider.</li>
        <li>Prices are set by the vendor and quoted in Nigerian naira. The platform fee, currently ₦0, is always shown as a separate line.</li>
        <li>If capacity is unavailable after a late payment, you are offered an alternative or a refund; the payment is never silently kept.</li>
      </ul>

      <h2 className="mt-8 text-xl font-semibold">Cancellations and refunds</h2>
      <p className="mt-2 text-sm text-muted">Unpaid reservations can be cancelled at any time. Paid orders may request cancellation before preparation starts; the vendor&apos;s disclosed policy (shown on their storefront and versioned) applies. Refunds are executed through the payment provider and recorded only when confirmed with evidence.</p>

      <h2 className="mt-8 text-xl font-semibold">Pickup</h2>
      <p className="mt-2 text-sm text-muted">Orders are released only against a valid, single-use pickup code presented at the vendor&apos;s counter within the pickup window plus the vendor&apos;s grace period. Uncollected orders after that period are marked not collected; the vendor&apos;s policy determines any remedy.</p>

      <h2 className="mt-8 text-xl font-semibold">Vendors</h2>
      <p className="mt-2 text-sm text-muted">Vendors are responsible for food safety, accuracy of menus and allergen notes, honouring paid orders, and their own payment account with the provider. Payouts and fees are agreed in a separate written pilot agreement.</p>

      <h2 className="mt-8 text-xl font-semibold">Test mode</h2>
      <p className="mt-2 text-sm text-muted">While the line at the bottom of each page says payments run in test mode, nothing on the site is a real offer, order or payment.</p>

      <h2 className="mt-8 text-xl font-semibold">No warranties of outcomes</h2>
      <p className="mt-2 text-sm text-muted">{BRAND.name} does not claim reduced waste, shorter queues or higher profit for any vendor until measured in a consented pilot and published with its method.</p>
    </article>
  );
}
