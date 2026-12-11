import { headers } from "next/headers";
import { AppShell } from "@/components/app/app-shell";
import { requireContext } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  // Return a signed-out visitor to the page they asked for (the cart, an order) after sign-in; sign-in re-checks the path.
  const asked = (await headers()).get("x-cadenro-path") ?? "";
  const ctx = await requireContext(asked.startsWith("/app") ? asked : "/app");
  return <AppShell ctx={ctx}>{children}</AppShell>;
}
