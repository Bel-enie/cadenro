import { ok, requireApiUser, route } from "@/lib/api";
import { DomainError } from "@/lib/errors";
import { maybeRunJobs } from "@/modules/jobs";
import { getOrderForStudent } from "@/modules/orders";

export const dynamic = "force-dynamic";

export const GET = route<{ orderId: string }>(async (_req, { params }) => {
  const user = await requireApiUser();
  const { orderId } = await params;
  await maybeRunJobs();
  const order = await getOrderForStudent(user.id, orderId);
  if (!order) throw new DomainError("NOT_FOUND", "Order not found.");
  return ok(order);
});
