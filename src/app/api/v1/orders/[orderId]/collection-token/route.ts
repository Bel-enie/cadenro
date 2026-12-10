import QRCode from "qrcode";
import { assertSameOrigin, ok, requireApiUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/auth";
import { getCollectionToken, rotateCollectionToken } from "@/modules/fulfilment";
import { qrPayload } from "@/modules/fulfilment/tokens";

export const dynamic = "force-dynamic";

async function withImage(t: { qrPayload: string; manualCode: string; expiresAt: string; issuedAt: string }) {
  const qrImage = await QRCode.toDataURL(t.qrPayload, { errorCorrectionLevel: "M", margin: 1, width: 320, color: { dark: "#142521", light: "#ffffff" } });
  return { ...t, qrImage };
}

/** GET — the student's current pickup code (auto-rotates an expired one). Contains no PII. */
export const GET = route<{ orderId: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const { orderId } = await params;
  await rateLimit(`token-read:${user.id}`, 60, 60);
  return ok(await withImage(await getCollectionToken(user.id, orderId)));
});

/** POST — rotate (revoke the current code and issue a fresh one). */
export const POST = route<{ orderId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { orderId } = await params;
  const token = await rotateCollectionToken(user.id, orderId);
  const current = await getCollectionToken(user.id, orderId);
  return ok(await withImage({ ...current, qrPayload: qrPayload(token) }));
});
