import type { LucideIcon } from "lucide-react";
import { Building2, CalendarDays, ChefHat, Code2, CreditCard, GraduationCap, LifeBuoy, Users } from "lucide-react";

/**
 * "Built for the campus ecosystem" strip under the hero.
 *
 * The entries are categories, deliberately not organisations: no university, community or payment
 * provider is named or shown with a logo until the relationship is confirmed in writing and the logo
 * is licensed for this use. When that happens, replace the icon of the matching entry with the logo
 * and keep the label; the layout, motion and accessibility behaviour stay the same.
 */
const ENTRIES: Array<{ label: string; icon: LucideIcon }> = [
  { label: "Universities", icon: GraduationCap },
  { label: "Campus kitchens", icon: ChefHat },
  { label: "Student communities", icon: Users },
  { label: "Hostels and faculties", icon: Building2 },
  { label: "Payment providers", icon: CreditCard },
  { label: "Developer communities", icon: Code2 },
  { label: "Convocations and events", icon: CalendarDays },
  { label: "Campus support desks", icon: LifeBuoy },
];

export function EcosystemMarquee() {
  const track = [...ENTRIES, ...ENTRIES]; // one duplicate so the loop is seamless; the copy is hidden from assistive tech
  return (
    <section aria-labelledby="ecosystem-h" className="border-y border-border bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="ecosystem-h" className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-muted">
            Built for the campus ecosystem
          </h2>
          <p className="text-xs text-faint">Partner logos appear here as relationships are confirmed.</p>
        </div>
        <div className="marquee mt-6">
          <ul className="marquee-track" aria-label="Who Cadenro is built for">
            {track.map((e, i) => (
              <li key={`${e.label}-${i}`} aria-hidden={i >= ENTRIES.length || undefined} className="marquee-item rounded-full border border-border bg-canvas text-muted hover:text-ink">
                <e.icon className="size-5 shrink-0 text-primary" aria-hidden />
                <span>{e.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
