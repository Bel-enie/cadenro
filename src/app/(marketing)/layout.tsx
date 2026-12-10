import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteNav } from "@/components/marketing/site-nav";
import { ModeBadges } from "@/components/mode-badges";
import { currentContext } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const ctx = await currentContext().catch(() => null);
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteNav ctx={ctx} />
      <div className="border-b border-border bg-surface-2/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-1.5 text-xs text-muted sm:px-6">
          <span>Every vendor, meal and order shown is labelled with its data mode.</span>
          <ModeBadges />
        </div>
      </div>
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
