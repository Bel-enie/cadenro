import { assertSameOrigin, ok, readJson, requireApiUser, route } from "@/lib/api";
import { createEventRequest, listCustomerEvents } from "@/modules/events";

export const dynamic = "force-dynamic";

/** GET — the signed-in customer's event enquiries. POST — send a kitchen an event enquiry. */
export const GET = route(async () => {
  const user = await requireApiUser();
  return ok(await listCustomerEvents(user.id));
});

export const POST = route(async (req) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  return ok(await createEventRequest(user.id, await readJson(req)), { status: 201 });
});
