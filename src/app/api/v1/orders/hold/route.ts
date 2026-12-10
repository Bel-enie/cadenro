import { assertSameOrigin, ok, readJson, requireApiUser, requireIdempotencyKey, route } from "@/lib/api";
import { rateLimit } from "@/lib/auth";
import { createHold } from "@/modules/reservations";

export const dynamic = "force-dynamic";

/** POST /api/v1/orders/hold — atomic capacity hold (TRD §9). Requires Idempotency-Key. */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const key = requireIdempotencyKey(req);
  await rateLimit(`hold:${user.id}`, 20, 60);
  const body = await readJson(req);
  const result = await createHold(user.id, body, key);
  return ok(result, { status: result.replayed ? 200 : 201 });
});
