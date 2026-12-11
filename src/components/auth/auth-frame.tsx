import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Wordmark } from "@/components/marketing/site-nav";
import { ModeFootnote } from "@/components/mode-badges";

/**
 * Shared frame for the sign-in and sign-up pages: a full-width top bar (back arrow and logo on the left, the
 * switch to the other form on the right), then one centered card. The operating-mode badges sit inside the
 * card so nobody signs in without seeing whether kitchens and payments are real.
 */
export function AuthFrame({
  title,
  lead,
  switchPrompt,
  switchLabel,
  switchHref,
  children,
  footer,
}: {
  title: string;
  lead: ReactNode;
  switchPrompt: string;
  switchLabel: string;
  switchHref: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href="/"
              aria-label="Back to home"
              title="Back to home"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-control text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <ArrowLeft aria-hidden className="size-[18px]" />
            </Link>
            <Wordmark size="sm" className="sm:hidden" />
            <Wordmark className="max-sm:hidden" />
          </div>
          <p className="shrink-0 text-right text-sm text-muted">
            <span className="max-sm:sr-only">{switchPrompt} </span>
            <Link
              href={switchHref}
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              {switchLabel}
            </Link>
          </p>
        </div>
      </header>
      <main
        id="main"
        className="flex flex-1 items-start justify-center px-4 pb-12 pt-8 sm:pt-16"
      >
        <div className="w-full max-w-[448px]">
          <section className="rounded-showcase border border-border/70 bg-surface p-6 shadow-showcase sm:p-8">
            <h1 className="text-center font-sans text-[26px] font-bold leading-tight tracking-[-0.025em]">
              {title}
            </h1>
            <p className="mx-auto mt-2 max-w-sm text-center text-sm text-muted">
              {lead}
            </p>
            <div className="mt-6">{children}</div>
          </section>
          {footer && (
            <div className="mt-6 px-2 text-center text-xs leading-relaxed text-muted">
              {footer}
            </div>
          )}
          <ModeFootnote className="mt-6 text-center text-xs text-muted" />
        </div>
      </main>
    </>
  );
}
