import { assertSameOrigin, ok, readJson, requireApiUser, route } from "@/lib/api";
import { getEventForCustomer, postCustomerMessage } from "@/modules/events";

export const dynamic = "force-dynamic";

export const POST = route<{ requestId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { requestId } = await params;
  await postCustomerMessage(user.id, requestId, await readJson(req));
  return ok(await getEventForCustomer(user.id, requestId), { status: 201 });
});
