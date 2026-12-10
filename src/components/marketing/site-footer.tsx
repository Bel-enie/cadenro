import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { Wordmark } from "./site-nav";

const columns = [
  { title: "Product", links: [{ href: "/marketplace", label: "Marketplace" }, { href: "/how-it-works", label: "How it works" }, { href: "/for-vendors", label: "For vendors" }, { href: "/#planner", label: "Production planner" }] },
  { title: "Support", links: [{ href: "/help", label: "Help & FAQ" }, { href: "/help#order-issues", label: "Problem with an order" }, { href: "/help#vendors", label: "Vendor onboarding" }] },
  { title: "Legal", links: [{ href: "/privacy", label: "Privacy" }, { href: "/terms", label: "Pilot terms" }] },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Wordmark />
          <p className="mt-3 max-w-xs text-sm text-muted">{BRAND.tagline} Built by {BRAND.team} for the GDG OAU Builders Jam 2026. An original campus food pre-ordering product for Obafemi Awolowo University, Ile-Ife.</p>
        </div>
        {columns.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="text-sm font-semibold text-ink">{c.title}</p>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-ink">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            © 2026 {BRAND.team}. Prices in Nigerian naira; times in West Africa Time. Not affiliated with Obafemi Awolowo University.
          </p>
          <p>No pilot results are claimed anywhere on this site. Numbers shown come from seeded demo data and are labelled as such.</p>
        </div>
      </div>
    </footer>
  );
}
