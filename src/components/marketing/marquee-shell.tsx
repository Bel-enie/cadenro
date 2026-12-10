"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Pause, Play } from "lucide-react";

/**
 * Seamless logo marquee. The list is rendered twice and slides by exactly half its width; the copy is hidden
 * from assistive technology. It pauses on hover, on keyboard focus, with the visible Pause button (WCAG 2.2.2),
 * and whenever it is scrolled out of view. Reduced motion shows a static, wrapped row instead.
 *
 * `repeat` lays a short list out several times inside each half so the loop is wider than the viewport and never
 * shows a gap; every repetition after the first is hidden from assistive technology and from the reduced-motion
 * row. `reverse` scrolls left to right, and `seconds` sets the loop length.
 */
export function MarqueeShell({
  heading,
  headingId,
  listLabel,
  items,
  repeat = 1,
  reverse = false,
  seconds = 46,
}: {
  heading: string;
  headingId: string;
  listLabel: string;
  items: Array<{ id: string; label: string; node: ReactNode }>;
  repeat?: number;
  reverse?: boolean;
  seconds?: number;
}) {
  const [paused, setPaused] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) delete el.dataset.offscreen;
        else el.dataset.offscreen = "";
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <>
      <div className="relative flex items-center justify-center gap-4">
        <span aria-hidden className="h-px w-10 bg-border sm:w-16" />
        <h2
          id={headingId}
          className="text-center font-sans text-sm font-medium uppercase tracking-[0.12em] text-muted sm:text-base"
        >
          {heading}
        </h2>
        <span aria-hidden className="h-px w-10 bg-border sm:w-16" />
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          title={paused ? "Play logo animation" : "Pause logo animation"}
          className="absolute right-0 top-1/2 inline-grid size-8 -translate-y-1/2 place-items-center rounded-full text-faint transition-colors hover:bg-surface-2 hover:text-ink motion-reduce:hidden"
        >
          {paused ? (
            <Play aria-hidden className="size-3.5" />
          ) : (
            <Pause aria-hidden className="size-3.5" />
          )}
          <span className="sr-only">
            {paused ? "Play" : "Pause"} logo animation
          </span>
        </button>
      </div>
      <div
        ref={ref}
        className="marquee mt-8 sm:mt-10"
        data-paused={paused ? "" : undefined}
        data-reverse={reverse ? "" : undefined}
        style={{ "--marquee-seconds": `${seconds}s` } as CSSProperties}
      >
        <ul className="marquee-track" aria-label={listLabel}>
          {items.map((i) => (
            <li key={i.id} className="marquee-item" title={i.label}>
              {i.node}
            </li>
          ))}
          {Array.from({ length: repeat * 2 - 1 }, (_, n) =>
            items.map((i) => (
              <li
                key={`copy-${n}-${i.id}`}
                className="marquee-item"
                aria-hidden="true"
              >
                {i.node}
              </li>
            )),
          )}
        </ul>
      </div>
    </>
  );
}
