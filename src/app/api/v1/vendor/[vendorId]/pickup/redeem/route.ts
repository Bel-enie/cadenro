import { z } from "zod";
import { assertSameOrigin, ok, readJson, requireApiUser, requireIdempotencyKey, route } from "@/lib/api";
import { DomainError } from "@/lib/errors";
import { redeemPickupCode } from "@/modules/fulfilment";

export const dynamic = "force-dynamic";

/** POST { code } with Idempotency-Key — atomic single-use redemption. */
export const POST = route<{ vendorId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const key = requireIdempotencyKey(req);
  const { vendorId } = await params;
  const body = z.object({ code: z.string().trim().min(4).max(400) }).safeParse(await readJson(req));
  if (!body.success) throw new DomainError("VALIDATION_ERROR", "Enter or scan a pickup code.");
  const result = await redeemPickupCode(user.id, vendorId, body.data.code, key);
  return ok(result, { status: result.replayed ? 200 : 201 });
});
