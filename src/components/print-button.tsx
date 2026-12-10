"use client";

import { Printer } from "lucide-react";
import { cn } from "@/components/ui";

/** Opens the browser's print dialog; the workspace rail and top bar are hidden in print. */
export function PrintButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2",
        className,
      )}
    >
      <Printer className="size-4 text-muted" aria-hidden /> Print
    </button>
  );
}
