import { ScrollEffects } from "@/components/marketing/scroll-effects";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteNav } from "@/components/marketing/site-nav";
import { currentContext } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const ctx = await currentContext().catch(() => null);
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteNav ctx={ctx} />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <SiteFooter />
      <ScrollEffects />
    </div>
  );
}
