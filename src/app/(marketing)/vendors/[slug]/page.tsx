import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getVendorBySlug } from "@/modules/catalog";
import { vendorReviews } from "@/modules/reviews";
import { ReviewList } from "@/components/reviews/review-list";
import { Storefront } from "@/components/storefront";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const v = await getVendorBySlug(slug);
  return { title: v ? v.name : "Vendor", alternates: { canonical: `/vendors/${slug}` } };
}

export default async function VendorPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const v = await getVendorBySlug(slug);
  if (!v) notFound();
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Storefront v={v} />
      <ReviewList {...(await vendorReviews(v.id))} className="mt-12" />
    </div>
  );
}
