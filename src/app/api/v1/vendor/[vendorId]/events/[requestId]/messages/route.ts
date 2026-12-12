import { assertSameOrigin, ok, readJson, requireApiUser, route } from "@/lib/api";
import { getEventForVendor, postKitchenMessage } from "@/modules/events";

export const dynamic = "force-dynamic";

export const POST = route<{ vendorId: string; requestId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { vendorId, requestId } = await params;
  await postKitchenMessage(user.id, vendorId, requestId, await readJson(req));
  return ok(await getEventForVendor(user.id, vendorId, requestId), { status: 201 });
});
