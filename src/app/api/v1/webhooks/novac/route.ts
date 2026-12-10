import type { NextRequest } from "next/server";
import { rateLimit } from "@/lib/auth";
import { clientIp, ok, route } from "@/lib/api";
import { ingestUntrustedWebhook } from "@/modules/payments/webhook";

/**
 * POST /api/v1/webhooks/novac — Cadenro's own ingress path. Until Novac's signature scheme is documented,
 * payloads are untrusted hints: recorded, deduplicated and used only to trigger independent verification.
 */
export const POST = route(async (req: NextRequest) => {
  await rateLimit(`webhook:${clientIp(req)}`, 60, 60);
  const raw = await req.text();
  const result = await ingestUntrustedWebhook(raw);
  return ok({ received: true, trusted: false, ...result });
});
