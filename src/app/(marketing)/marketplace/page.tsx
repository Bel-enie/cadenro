import type { Metadata } from "next";
import { MarketplaceBrowser } from "@/components/marketplace-browser";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Menus", alternates: { canonical: "/marketplace" } };

export default async function MarketplacePage({ searchParams }: { searchParams: Promise<{ q?: string; c?: string }> }) {
  const { q = "", c = "" } = await searchParams;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <PageHeader eyebrow="Campus kitchens" title="Today's menus" lead="Browse dishes, prices and pickup windows from kitchens taking pre-orders. Sign in only when you are ready to reserve a plate and pay." />
      <MarketplaceBrowser q={q} c={c} basePath="/vendors" action="/marketplace" />
    </div>
  );
}
