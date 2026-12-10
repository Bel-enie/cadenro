import { ok, route } from "@/lib/api";
import { DomainError } from "@/lib/errors";
import { getVendorBySlug } from "@/modules/catalog";

export const dynamic = "force-dynamic";

export const GET = route<{ slug: string }>(async (_req, { params }) => {
  const { slug } = await params;
  const v = await getVendorBySlug(slug);
  if (!v) throw new DomainError("NOT_FOUND", "Vendor not found.");
  return ok(v);
});
