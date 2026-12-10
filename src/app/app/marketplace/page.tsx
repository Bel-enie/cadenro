import type { Metadata } from "next";
import { MarketplaceBrowser } from "@/components/marketplace-browser";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Marketplace" };

export default async function AppMarketplacePage({ searchParams }: { searchParams: Promise<{ q?: string; c?: string }> }) {
  const { q = "", c = "" } = await searchParams;
  return (
    <div>
      <PageHeader title="Marketplace" lead="Add meals from one vendor, then choose a pickup window in your cart." />
      <MarketplaceBrowser q={q} c={c} basePath="/app/vendors" action="/app/marketplace" />
    </div>
  );
}
