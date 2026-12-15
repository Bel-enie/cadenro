import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { modeCopy } from "@/lib/mode-copy";
import { Card } from "@/components/ui";

export const metadata: Metadata = { title: "Help & FAQ", alternates: { canonical: "/help" } };

const sections = (
  mode: ReturnType<typeof modeCopy>,
): Array<{
  id: string;
  title: string;
  items: Array<[string, React.ReactNode]>;
}> => [
  {
    id: "ordering",
    title: "Ordering and paying",
    items: [
      [
        "Why can I only order from one vendor at a time?",
        "Each order is one kitchen, one pickup window and one payment, so the kitchen's plan and your pickup code stay unambiguous. Place a second order for another vendor.",
      ],
      [
        "My reservation timer ran out. Was I charged?",
        "No. An expired hold releases the portions and window; nothing is charged unless a payment is verified. If you had already paid when it expired, we try to re-reserve or open a case so you are never out of pocket silently.",
      ],
      [
        "The order says “Checking payment”. How long does it take?",
        "Usually seconds. The server confirms with the provider directly and re-checks with backoff if the provider is slow. If it stays pending for long, the page keeps updating and support can see the attempt.",
      ],
      [
        "I paid but the window was full.",
        "Your order shows “Paid, needs resolution” and a case is opened automatically. The vendor or support offers another window (with your agreement) or a refund. Check your alerts.",
      ],
    ],
  },
  {
    id: "order-issues",
    title: "Problems with an order",
    items: [
      [
        "My pickup code does not scan.",
        "Use the 10-character manual code under the QR, or tap “Get a fresh code”. Codes expire after your window plus the vendor's grace period.",
      ],
      [
        "The vendor cannot fulfil my order.",
        "The order shows “Problem with order” and a case is opened; support arranges an alternative or a refund. Refunds are recorded only when confirmed with evidence, and you are notified.",
      ],
      [
        "I want to cancel.",
        "Unpaid reservations cancel instantly. Paid orders can request cancellation before preparation starts; the vendor's disclosed policy applies.",
      ],
      [
        "Who do I contact?",
        <>
          Email{" "}
          <a className="underline" href={`mailto:${BRAND.supportEmail}`}>
            {BRAND.supportEmail}
          </a>{" "}
          with your order reference (shown on the order page). This address is a
          placeholder until the pilot support channel is agreed; it is not
          monitored yet.
        </>,
      ],
    ],
  },
  {
    id: "vendors",
    title: "Vendors",
    items: [
      [
        "How do I join?",
        <>
          Create an account, then request onboarding from{" "}
          <Link href="/app/settings#vendor" className="underline">
            your account settings
          </Link>
          . An administrator approves the merchant and links a payment account
          before publishing is possible.
        </>,
      ],
      [
        "Can I add staff?",
        "Yes: managers, kitchen and pickup roles, by email, from Settings &amp; staff. Each role sees only the tools it needs.",
      ],
      [
        "How are payouts handled?",
        "This build has no automated payouts or wallet. Verified payments are recorded in your ledger for reconciliation against the provider statement; payout arrangements are part of the pilot terms.",
      ],
    ],
  },
  {
    id: "data",
    title: "Modes and your data",
    items: [
      [
        `What does “${mode.payments.label}” mean?`,
        mode.payments.detail,
      ],
      [
        "How do I give feedback?",
        <>
          Use the{" "}
          <Link href="/feedback" className="underline">
            feedback form
          </Link>
          . It takes about three minutes and needs no account. Tell us what works and what doesn&apos;t.
        </>,
      ],
      [
        "What do you store?",
        <>
          Name, email, orders, payment references (never card details), pickup
          events and audit logs. See the{" "}
          <Link href="/privacy" className="underline">
            privacy page
          </Link>
          .
        </>,
      ],
    ],
  },
];

export default function HelpPage() {
  const list = sections(modeCopy());
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Help &amp; FAQ
      </h1>
      <nav aria-label="Sections" className="mt-4 flex flex-wrap gap-2 text-sm">
        {list.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="rounded-full border border-border bg-surface px-3 py-1 hover:bg-surface-2"
          >
            {s.title}
          </a>
        ))}
      </nav>
      {list.map((s) => (
        <section
          key={s.id}
          id={s.id}
          className="mt-10 scroll-mt-24"
          aria-labelledby={`${s.id}-h`}
        >
          <h2 id={`${s.id}-h`} className="text-xl font-semibold">
            {s.title}
          </h2>
          <div className="mt-3 space-y-3">
            {s.items.map(([q, a]) => (
              <Card key={q} className="p-4">
                <p className="font-medium">{q}</p>
                <p className="mt-1 text-sm text-muted">{a}</p>
              </Card>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
