import { AppShell } from "@/components/app/app-shell";
import { requireContext } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireContext("/app");
  return <AppShell ctx={ctx}>{children}</AppShell>;
}
