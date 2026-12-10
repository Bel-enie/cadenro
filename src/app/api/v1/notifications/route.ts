import { assertSameOrigin, ok, readJson, requireApiUser, route } from "@/lib/api";
import { maybeRunJobs } from "@/modules/jobs";
import { listNotifications, markRead, unreadCount } from "@/modules/notifications";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const user = await requireApiUser();
  await maybeRunJobs();
  const [items, unread] = await Promise.all([listNotifications(user.id), unreadCount(user.id)]);
  return ok({ items, unread });
});

/** POST { id } or { id: "all" } — mark read. */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const body = (await readJson(req)) as { id?: string };
  await markRead(user.id, typeof body.id === "string" && body.id ? body.id : "all");
  return ok({ unread: await unreadCount(user.id) });
});
