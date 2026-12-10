import { z } from "zod";
import { assertSameOrigin, ok, readJson, requireApiUser, route } from "@/lib/api";
import { DomainError } from "@/lib/errors";
import { markException, markPreparing, markReady, recordArrival } from "@/modules/fulfilment";
import { getOrderForVendor } from "@/modules/orders";

export const dynamic = "force-dynamic";

/** POST /vendor/:vendorId/orders/:orderId/(prepare|ready|exception|arrived) { version, reason? } */
export const POST = route<{ vendorId: string; orderId: string; action: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { vendorId, orderId, action } = await params;
  const body = z.object({ version: z.coerce.number().int().min(1).optional(), reason: z.string().trim().max(500).optional() }).safeParse(await readJson(req));
  if (!body.success) throw new DomainError("VALIDATION_ERROR", "Invalid request.");
  const version = body.data.version;
  switch (action) {
    case "prepare":
      if (version === undefined) throw new DomainError("VALIDATION_ERROR", "version is required.");
      await markPreparing(user.id, vendorId, orderId, version);
      break;
    case "ready":
      if (version === undefined) throw new DomainError("VALIDATION_ERROR", "version is required.");
      await markReady(user.id, vendorId, orderId, version);
      break;
    case "exception":
      if (version === undefined) throw new DomainError("VALIDATION_ERROR", "version is required.");
      await markException(user.id, vendorId, orderId, version, body.data.reason ?? "");
      break;
    case "arrived":
      await recordArrival(user.id, vendorId, orderId);
      break;
    default:
      throw new DomainError("NOT_FOUND", "Unknown action.");
  }
  return ok(await getOrderForVendor(vendorId, orderId));
});
