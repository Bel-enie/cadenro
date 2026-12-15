import { ScrollEffects } from "@/components/marketing/scroll-effects";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteNav } from "@/components/marketing/site-nav";
import { structuredDataJson } from "@/lib/project/structured-data";
import { currentContext } from "@/lib/session";
import { SITE_URL } from "@/lib/site-url";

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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredDataJson(SITE_URL) }} />
    </div>
  );
}
