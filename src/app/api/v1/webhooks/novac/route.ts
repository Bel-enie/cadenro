import type { NextRequest } from "next/server";
import { rateLimit } from "@/lib/auth";
import { clientIp, ok, route } from "@/lib/api";
import { ingestUntrustedWebhook, isAllowlistedSource } from "@/modules/payments/webhook";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/webhooks/novac — the address to enter as the webhook URL in the Novac dashboard (Settings → API settings).
 * Novac's webhooks are unsigned by its documentation, so a payload is only a hint that makes Cadenro verify the payment
 * itself; `trusted` only records whether it came from the documented source address. Answers 200 on receipt as Novac
 * requires; unknown references are recorded and ignored.
 */
export const POST = route(async (req: NextRequest) => {
  const ip = clientIp(req);
  if (!isAllowlistedSource(ip)) await rateLimit(`webhook:${ip}`, 60, 60);
  const raw = await req.text();
  const result = await ingestUntrustedWebhook(raw, { ip });
  return ok({ received: true, ...result });
});
