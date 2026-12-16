import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Privacy", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <article className="prose-cadenro mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Privacy</h1>
      <p className="mt-2 text-sm text-muted">Draft for the pilot. Last updated 16 December 2026. Written by {BRAND.team}, not legal counsel; it will be reviewed before any real-money pilot.</p>

      <h2 className="mt-8 text-xl font-semibold">What we collect</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
        <li>Account: name, email, a salted password hash. We never see or store card details; payment happens on the provider&apos;s pages.</li>
        <li>Payment provider: to open a checkout, Cadenro sends Novac your name, your email, the order reference and the amount, because Novac&apos;s hosted checkout requires them. Nothing else about you is shared with Novac.</li>
        <li>Orders: items, quantities, amounts in kobo, pickup window, and the four state histories (payment, capacity, kitchen, refund).</li>
        <li>Payments: the provider&apos;s transaction reference, verified amount and currency, and the time of verification.</li>
        <li>Pickup: issue, rotation, validation and redemption events for pickup codes. The code itself carries only an opaque token id, an expiry and a signature.</li>
        <li>Operational: notifications we sent you, support cases about your orders, and audit logs of staff and admin actions.</li>
        <li>Technical: IP-based rate-limit counters (short-lived) and a session cookie. No advertising or analytics trackers.</li>
      </ul>

      <h2 className="mt-8 text-xl font-semibold">How we use it</h2>
      <p className="mt-2 text-sm text-muted">To reserve capacity, verify payments, tell the kitchen what to cook, hand your order over to you and only you, resolve problems, and reconcile money with vendors. Vendors see your first name, your order and pickup events; they do not see your email or payment details.</p>

      <h2 className="mt-8 text-xl font-semibold">Reviews</h2>
      <p className="mt-2 text-sm text-muted">If you review an order you collected, your first name, star rating, comment and the dishes in that order appear on the kitchen&apos;s page. Your surname and email never do.</p>

      <h2 className="mt-8 text-xl font-semibold">Feedback</h2>
      <p className="mt-2 text-sm text-muted">
        If you use the <a className="underline" href="/feedback">feedback form</a>, we store your answers, the kind of device (phone, tablet or computer) and a one-way hash of your network address, used only to stop spam and duplicates. If you are signed in, the response is linked to your account. An email or phone number you give is seen only by the Cadenro team. We quote your first name and comments publicly only if you tick the box that allows it, and only after the team chooses to. We may publish totals across all answers (for example how many said they would use Cadenro), never one person&rsquo;s other answers.
      </p>

      <h2 className="mt-8 text-xl font-semibold">Retention</h2>
      <p className="mt-2 text-sm text-muted">Financial records (orders, payment verifications, ledger entries, audit logs) are append-only and kept for the pilot&apos;s accounting period. You can ask us to delete your account; we then remove your name and email and keep the financial records under an anonymised identifier.</p>

      <h2 className="mt-8 text-xl font-semibold">Test mode</h2>
      <p className="mt-2 text-sm text-muted">While the line at the bottom of each page says payments run in test mode, no real money is charged, and accounts and orders may be reset at any time.</p>

      <h2 className="mt-8 text-xl font-semibold">Contact</h2>
      <p className="mt-2 text-sm text-muted">
        <a className="underline" href={`mailto:${BRAND.supportEmail}`}>
          {BRAND.supportEmail}
        </a>{" "}
        (read by the Cadenro team).
      </p>
    </article>
  );
}
