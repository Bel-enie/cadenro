"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui";

/**
 * Button + panel menu. Opens with a 240ms fade/rise (from below when `placement="up"`), closes on Escape, an
 * outside click, choosing a link or navigating, and returns focus to the button. The first link takes focus.
 */
export function PopoverMenu({
  button,
  buttonClassName,
  buttonLabel,
  children,
  panelClassName,
  align = "right",
  placement = "down",
}: {
  button: ReactNode;
  buttonClassName?: string;
  buttonLabel?: string;
  children: ReactNode;
  panelClassName?: string;
  align?: "left" | "right";
  placement?: "down" | "up";
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("a,button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={buttonLabel}
        onClick={() => setOpen((o) => !o)}
        className={buttonClassName}
      >
        {button}
      </button>
      <div
        ref={panel}
        id={id}
        hidden={!open}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) setOpen(false);
        }}
        className={cn(
          "absolute z-50 w-64 rounded-card border border-border bg-surface p-2 shadow-showcase",
          align === "right" ? "right-0" : "left-0",
          placement === "down"
            ? "top-full mt-2 origin-top"
            : "bottom-full mb-2 origin-bottom",
          open && "animate-enter-fast",
          panelClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}
