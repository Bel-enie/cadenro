"use server";

import { redirect } from "next/navigation";
import { requirePlatformRole } from "@/lib/auth";
import { isDomainError } from "@/lib/errors";
import { requireContext } from "@/lib/session";
import { isSampleEnvironment, nonSampleVendorCount, resetDemo } from "@/modules/demo/seed";
import { setFeedbackName, setFeedbackPublished, setFeedbackStatus } from "@/modules/feedback";
import { runJobsOnce } from "@/modules/jobs";
import { approveVendor, recordConfirmedRefund, rejectRefund, resolveCase, suspendVendor } from "@/modules/support";

/** Admin console actions. Platform roles are re-checked inside each module call; this layer only shapes form data. */

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const safe = (p: string) => (p.startsWith("/admin") && !p.includes("//") ? p : "/admin");

async function run(back: string, fn: () => Promise<string | void>): Promise<never> {
  let msg: { ok?: string; error?: string } = {};
  try {
    msg = { ok: (await fn()) ?? "Done." };
  } catch (err) {
    if (!isDomainError(err)) throw err;
    msg = { error: err.message };
  }
  const url = new URL(safe(back), "http://local");
  url.searchParams.delete("ok");
  url.searchParams.delete("error");
  if (msg.ok) url.searchParams.set("ok", msg.ok);
  if (msg.error) url.searchParams.set("error", msg.error);
  redirect(`${url.pathname}${url.search}`);
}

export async function approveVendorAction(formData: FormData): Promise<void> {
  const ctx = await requireContext("/admin/vendors");
  await run("/admin/vendors", async () => {
    await approveVendor(ctx.user.id, s(formData, "vendorId"), s(formData, "paymentAccountRef"));
    return "Vendor approved and payment account linked.";
  });
}

export async function suspendVendorAction(formData: FormData): Promise<void> {
  const ctx = await requireContext("/admin/vendors");
  await run("/admin/vendors", async () => {
    await suspendVendor(ctx.user.id, s(formData, "vendorId"), s(formData, "reason"));
    return "Vendor suspended and unpublished.";
  });
}

export async function resolveCaseAction(formData: FormData): Promise<void> {
  const ctx = await requireContext("/admin/cases");
  const caseId = s(formData, "caseId");
  await run(`/admin/cases/${caseId}`, async () => {
    await resolveCase(ctx.user.id, caseId, Number(s(formData, "version")), s(formData, "resolution"));
    return "Case resolved; the student has been notified.";
  });
}

export async function confirmRefundAction(formData: FormData): Promise<void> {
  const ctx = await requireContext("/admin/cases");
  const back = s(formData, "back") || "/admin/refunds";
  await run(back, async () => {
    const naira = s(formData, "amountNaira");
    const kobo = /^\d+(\.\d{1,2})?$/.test(naira) ? Math.round(Number(naira) * 100).toString() : "0";
    await recordConfirmedRefund(ctx.user.id, s(formData, "refundCaseId"), kobo, s(formData, "providerRef"), s(formData, "evidenceRef"));
    return "Refund recorded in the ledger with its evidence reference.";
  });
}

export async function rejectRefundAction(formData: FormData): Promise<void> {
  const ctx = await requireContext("/admin/cases");
  const back = s(formData, "back") || "/admin/refunds";
  await run(back, async () => {
    await rejectRefund(ctx.user.id, s(formData, "refundCaseId"), s(formData, "reason"));
    return "Refund request rejected.";
  });
}

export async function setFeedbackPublishedAction(formData: FormData): Promise<void> {
  const ctx = await requireContext("/admin/feedback");
  const publish = s(formData, "publish") === "yes";
  await run("/admin/feedback", async () => {
    await setFeedbackPublished(ctx.user.id, s(formData, "id"), publish);
    return publish ? "Shown on /project." : "Taken off /project.";
  });
}

export async function setFeedbackNameAction(formData: FormData): Promise<void> {
  const ctx = await requireContext("/admin/feedback");
  await run("/admin/feedback", async () => {
    await setFeedbackName(ctx.user.id, s(formData, "id"), s(formData, "name"));
    return "Name corrected.";
  });
}

export async function setFeedbackStatusAction(formData: FormData): Promise<void> {
  const ctx = await requireContext("/admin/feedback");
  await run("/admin/feedback", async () => {
    await setFeedbackStatus(ctx.user.id, s(formData, "id"), s(formData, "status"));
    return "Response updated.";
  });
}

export async function runJobsAction(): Promise<void> {
  const ctx = await requireContext("/admin/system");
  await requirePlatformRole(ctx.user.id);
  const r = await runJobsOnce();
  redirect(`/admin/system?ok=${encodeURIComponent(`Jobs ran: ${r.expiredHolds} hold(s) expired, ${r.pollsChecked} payment poll(s), outbox ${r.outbox.processed} processed / ${r.outbox.failed} failed / ${r.outbox.dead} dead, ${r.noShows} no-show(s).`)}`);
}

export async function resetDemoAction(formData: FormData): Promise<void> {
  const ctx = await requireContext("/admin/system");
  await requirePlatformRole(ctx.user.id, ["ADMIN"]);
  if (!isSampleEnvironment()) redirect(`/admin/system?error=${encodeURIComponent("Data reset is refused outside demo data mode, and always with live payments.")}`);
  if (s(formData, "confirm") !== "RESET") redirect(`/admin/system?error=${encodeURIComponent("Type RESET to confirm.")}`);
  const real = await nonSampleVendorCount();
  if (real > 0) redirect(`/admin/system?error=${encodeURIComponent(`Data reset refused: ${real} kitchen(s) are not marked as seed data and a reset would erase them.`)}`);
  const summary = await resetDemo();
  redirect(`/admin/system?ok=${encodeURIComponent(`Seed data reset: ${summary.vendorSlugs.length} vendor(s), ${summary.paidOrders} paid order(s) seeded for ${summary.serviceDate}. Accounts and sign-ins were kept.`)}`);
}
