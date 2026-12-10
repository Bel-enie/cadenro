import { z } from "zod";
import { assertSameOrigin, ok, readJson, requireApiUser, route } from "@/lib/api";
import { DomainError } from "@/lib/errors";
import { validatePickupCode } from "@/modules/fulfilment";

export const dynamic = "force-dynamic";

/** POST { code } — staff preview of a presented QR payload or manual code. Does not redeem. */
export const POST = route<{ vendorId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { vendorId } = await params;
  const body = z.object({ code: z.string().trim().min(4).max(400) }).safeParse(await readJson(req));
  if (!body.success) throw new DomainError("VALIDATION_ERROR", "Enter or scan a pickup code.");
  return ok(await validatePickupCode(user.id, vendorId, body.data.code));
});
