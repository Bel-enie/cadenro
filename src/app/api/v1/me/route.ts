import { ok, route } from "@/lib/api";
import { DomainError } from "@/lib/errors";
import { currentContext } from "@/lib/session";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const ctx = await currentContext();
  if (!ctx) throw new DomainError("UNAUTHENTICATED", "Sign in to continue.");
  return ok({ user: { id: ctx.user.id, email: ctx.user.email, displayName: ctx.user.displayName }, memberships: ctx.memberships, platformRoles: ctx.platformRoles });
});
