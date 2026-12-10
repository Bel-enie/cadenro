import { z } from "zod";
import { assertSameOrigin, ok, readJson, requireApiUser, route } from "@/lib/api";
import { KITCHEN, requireVendorRole } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { approvePlan, getPlan } from "@/modules/planning";

export const dynamic = "force-dynamic";

/** GET ?serviceDayId=… — deterministic plan for a service day. */
export const GET = route<{ vendorId: string }>(async (req, { params }) => {
  const user = await requireApiUser();
  const { vendorId } = await params;
  await requireVendorRole(user.id, vendorId, KITCHEN);
  const serviceDayId = new URL(req.url).searchParams.get("serviceDayId");
  if (!serviceDayId || !z.uuid().safeParse(serviceDayId).success) throw new DomainError("VALIDATION_ERROR", "serviceDayId is required.");
  return ok(await getPlan(vendorId, serviceDayId));
});

/** POST { serviceDayId, inputHash, acknowledgeRisks } — approve the plan as computed from these exact inputs. */
export const POST = route<{ vendorId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { vendorId } = await params;
  const body = z.object({ serviceDayId: z.uuid(), inputHash: z.string().min(8).max(64), acknowledgeRisks: z.boolean().default(false) }).safeParse(await readJson(req));
  if (!body.success) throw new DomainError("VALIDATION_ERROR", "Invalid approval request.");
  return ok(await approvePlan(user.id, vendorId, body.data.serviceDayId, body.data.inputHash, body.data.acknowledgeRisks));
});
