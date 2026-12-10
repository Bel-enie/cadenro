import Link from "next/link";
import type { ReactNode } from "react";
import { formatNaira } from "@/lib/money";
import {
  formatDateTimeWAT,
  formatDateWAT,
  formatTimeWAT,
  formatWindowWAT,
} from "@/lib/time";
import type { Tone } from "@/modules/orders";

/** Small, dependency-free primitives shared by every surface. Server-component safe. */

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "accent";
type ButtonSize = "sm" | "md" | "lg";

// Control feedback: colour and shadow ease in 140ms, a press settles to 97% scale, disabled controls do neither.
const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-control font-medium select-none transition-[background-color,border-color,color,box-shadow,transform] duration-[140ms] ease-out-soft active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 motion-reduce:active:scale-100";
const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-white hover:bg-primary-dark hover:shadow-[0_8px_18px_-10px_rgb(168_54_26/0.75)] disabled:hover:bg-primary disabled:hover:shadow-none",
  secondary:
    "bg-surface text-ink border border-border hover:bg-surface-2 hover:border-faint/60",
  ghost: "text-ink hover:bg-surface-2",
  danger: "bg-danger text-white hover:brightness-95",
  accent:
    "bg-accent text-ink hover:bg-accent-dark hover:shadow-[0_8px_18px_-10px_rgb(221_158_18/0.8)]",
};
const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-4 text-sm",
  lg: "h-12 px-6 text-base",
};

export function buttonClass(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  extra?: string,
): string {
  return cn(buttonBase, buttonVariants[variant], buttonSizes[size], extra);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  href,
  children,
  ...rest
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  href?: string;
  children: ReactNode;
} & Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "className" | "children"
>) {
  if (href) {
    return (
      <Link href={href} className={buttonClass(variant, size, className)}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type={rest.type ?? "button"}
      className={buttonClass(variant, size, className)}
      {...rest}
    >
      {children}
    </button>
  );
}

const toneClasses: Record<Tone, string> = {
  neutral: "bg-surface-2 text-muted border-border",
  info: "bg-info-bg text-info border-info/20",
  success: "bg-success-bg text-success border-success/20",
  warning: "bg-warning-bg text-warning border-warning/25",
  danger: "bg-danger-bg text-danger border-danger/25",
};

export function Badge({
  tone = "neutral",
  children,
  className,
  title,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Card({
  children,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article" | "li";
}) {
  return (
    <Tag
      className={cn(
        "rounded-card border border-border bg-surface shadow-card",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function Notice({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      className={cn(
        "rounded-card border px-4 py-3 text-sm",
        toneClasses[tone],
        className,
      )}
    >
      {title && <p className="font-semibold">{title}</p>}
      {children && (
        <div className={cn(title && "mt-1", "text-current/90")}>{children}</div>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-card border border-dashed border-border bg-surface px-6 py-10 text-center">
      <p className="font-semibold text-ink">{title}</p>
      {body && (
        <p className="mx-auto mt-1 max-w-md text-sm text-muted">{body}</p>
      )}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("animate-pulse rounded-control bg-surface-2", className)}
    />
  );
}

export function PageHeader({
  title,
  lead,
  actions,
  eyebrow,
}: {
  title: string;
  lead?: ReactNode;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          {title}
        </h1>
        {lead && (
          <div className="mt-1 max-w-2xl text-sm text-muted">{lead}</div>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
}) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">
        {label}
      </p>
      <p
        className={cn(
          "mt-1 text-2xl font-semibold tabular tracking-tight",
          tone === "warning" && "text-warning",
          tone === "danger" && "text-danger",
          tone === "success" && "text-success",
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Card>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p className="text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputClass =
  "h-11 w-full rounded-control border border-border bg-surface px-3 text-sm text-ink placeholder:text-faint focus:border-primary";
export const textareaClass =
  "w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-primary";

export function Money({
  kobo,
  className,
}: {
  kobo: string | bigint | number;
  className?: string;
}) {
  return <span className={cn("tabular", className)}>{formatNaira(kobo)}</span>;
}

export function TimeWAT({
  iso,
  withDate = false,
}: {
  iso: string | Date;
  withDate?: boolean;
}) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return (
    <time dateTime={d.toISOString()} className="tabular">
      {withDate ? formatDateTimeWAT(d) : formatTimeWAT(d)} WAT
    </time>
  );
}

export function DateWAT({ iso }: { iso: string | Date }) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return <time dateTime={d.toISOString()}>{formatDateWAT(d)}</time>;
}

export function WindowWAT({
  start,
  end,
}: {
  start: string | Date;
  end: string | Date;
}) {
  return <span className="tabular">{formatWindowWAT(start, end)}</span>;
}

export function StateBadge({
  display,
}: {
  display: { label: string; tone: Tone };
}) {
  return <Badge tone={display.tone}>{display.label}</Badge>;
}

export function DemoLabel({ children = "Sample" }: { children?: ReactNode }) {
  return (
    <span
      className="inline-flex items-center rounded-full border border-warning/30 bg-warning-bg px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-warning"
      title="Sample listing"
    >
      {children}
    </span>
  );
}

export function Table({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-x-auto rounded-card border border-border bg-surface",
        className,
      )}
    >
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  );
}

export const thClass =
  "px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted border-b border-border bg-surface-2/60 whitespace-nowrap";
export const tdClass = "px-3 py-2.5 border-b border-border/70 align-top";
