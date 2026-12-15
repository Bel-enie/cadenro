import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Activity, Banknote, LogOut, MessageSquare, ScrollText, ShieldAlert, Store } from "lucide-react";
import { signOutAction } from "@/app/auth/actions";
import { Wordmark } from "@/components/marketing/site-nav";
import { ModeBadges } from "@/components/mode-badges";
import { Badge } from "@/components/ui";
import type { SessionContext } from "@/lib/session";

const items: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: "/admin", label: "Health", icon: Activity },
  { href: "/admin/cases", label: "Case queue", icon: ShieldAlert },
  { href: "/admin/refunds", label: "Refunds", icon: Banknote },
  { href: "/admin/vendors", label: "Vendors", icon: Store },
  { href: "/admin/feedback", label: "Feedback", icon: MessageSquare },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText },
];

export function AdminShell({ ctx, children }: { ctx: SessionContext; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas lg:flex-row">
      <aside className="border-b border-border bg-surface lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-4 py-3 lg:flex-col lg:items-start lg:gap-2">
          <Wordmark />
          <Badge tone="info">{ctx.platformRoles.join(", ").toLowerCase()}</Badge>
        </div>
        <nav aria-label="Admin" className="overflow-x-auto px-2 pb-2 lg:mt-4">
          <ul className="flex gap-1 lg:flex-col">
            {items.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="flex items-center gap-2 whitespace-nowrap rounded-control px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-ink">
                  <n.icon className="size-4" aria-hidden /> {n.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/admin/system" className="flex items-center gap-2 whitespace-nowrap rounded-control px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-ink">
                <Activity className="size-4" aria-hidden /> Jobs & demo data
              </Link>
            </li>
          </ul>
        </nav>
        <div className="hidden px-4 lg:mt-auto lg:block lg:pb-4">
          <ModeBadges className="mb-3" />
          <form action={signOutAction}>
            <button type="submit" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </form>
        </div>
      </aside>
      <main id="main" className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-4 flex items-center justify-between lg:hidden">
          <ModeBadges />
          <form action={signOutAction}>
            <button type="submit" className="text-sm text-muted underline">
              Sign out
            </button>
          </form>
        </div>
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
