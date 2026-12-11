import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Storefront } from "@/components/storefront";
import { getVendorBySlug } from "@/modules/catalog";
import { vendorReviews } from "@/modules/reviews";
import { ReviewList } from "@/components/reviews/review-list";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const v = await getVendorBySlug(slug);
  return { title: v ? v.name : "Vendor" };
}

export default async function AppVendorPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const v = await getVendorBySlug(slug);
  if (!v) notFound();
  return (
    <div>
      <Link href="/app/marketplace" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Marketplace
      </Link>
      <Storefront v={v} />
      <ReviewList {...(await vendorReviews(v.id))} className="mt-12" />
    </div>
  );
}
