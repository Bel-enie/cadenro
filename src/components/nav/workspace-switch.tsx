import Link from "next/link";
import { cn } from "@/components/ui";
import type { SessionContext } from "@/lib/session";

/**
 * Visible switch between the student app and the kitchen (and support) workspaces, for accounts that have more
 * than one. Plain links, so it works without script; the current workspace is marked with aria-current.
 */
export function WorkspaceSwitch({
  ctx,
  current,
  className,
}: {
  ctx: SessionContext;
  current: "student" | "vendor" | "admin";
  className?: string;
}) {
  const options = [
    { key: "student" as const, href: "/app", label: "Student", show: true },
    {
      key: "vendor" as const,
      href: "/vendor",
      label: "Kitchen",
      show: ctx.memberships.length > 0,
    },
    {
      key: "admin" as const,
      href: "/admin",
      label: "Support",
      show: ctx.platformRoles.length > 0,
    },
  ].filter((o) => o.show);
  if (options.length < 2) return null;
  return (
    <nav
      aria-label="Workspace"
      className={cn(
        "inline-flex rounded-full border border-border bg-surface-2/70 p-0.5 text-xs",
        className,
      )}
    >
      {options.map((o) => {
        const active = o.key === current;
        return (
          <Link
            key={o.key}
            href={o.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-full px-2.5 py-1 font-medium transition-[background-color,color,box-shadow] duration-[140ms]",
              active
                ? "bg-surface text-ink shadow-card"
                : "text-muted hover:text-ink",
            )}
          >
            {o.label}
          </Link>
        );
      })}
    </nav>
  );
}
