import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireContext } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireContext("/admin");
  if (ctx.platformRoles.length === 0) redirect("/app");
  return <AdminShell ctx={ctx}>{children}</AdminShell>;
}
