import type { Metadata } from "next";
import { PickupScanner } from "@/components/vendor/scanner";
import { PageHeader } from "@/components/ui";
import { PICKUP } from "@/lib/auth";
import { vendorPage } from "@/lib/vendor-page";

export const metadata: Metadata = { title: "Pickup scanner" };

export default async function PickupPage() {
  const { m } = await vendorPage("/vendor/pickup", PICKUP);
  return (
    <div>
      <PageHeader title="Pickup scanner" lead="Validate the student's code, check the preview against what you are handing over, then confirm. Each code works exactly once; a second scan is rejected, and a retry of the same confirmation is replayed safely." />
      <PickupScanner vendorId={m.vendorId} />
    </div>
  );
}
