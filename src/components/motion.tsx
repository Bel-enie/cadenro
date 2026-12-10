"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/**
 * Shared motion primitives. Tokens live in globals.css (durations 140/240/320ms, out-soft and in-out-soft
 * easing). These components only add behaviour that CSS cannot express on its own.
 */

/**
 * One-time reveal for content that starts below the fold. Server-rendered content stays visible: the element
 * is only hidden after hydration, only if it is still below the viewport, and never under reduced motion.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = "div",
  effect,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "li" | "ul";
  /** Named entrance (globals.css) instead of the default short rise: zoom-in, slide-up, fade-up or fade. */
  effect?: "zoom-in" | "slide-up" | "fade-up" | "fade";
}) {
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    el.dataset.reveal = "pending";
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.dataset.reveal = "shown";
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const style = delay
    ? ({ "--reveal-delay": `${delay}ms` } as CSSProperties)
    : undefined;
  return (
    <Tag
      ref={ref as never}
      className={className}
      style={style}
      data-effect={effect}
    >
      {children}
    </Tag>
  );
}

/** Replays a small scale bump whenever `value` changes after the first render (cart count, quantities). */
export function Bump({
  value,
  className,
  children,
}: {
  value: string | number;
  className?: string;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(value);
  useEffect(() => {
    const el = ref.current;
    if (!el || previous.current === value) return;
    previous.current = value;
    el.classList.remove("animate-bump");
    void el.offsetWidth; // restart the animation
    el.classList.add("animate-bump");
  }, [value]);
  return (
    <span ref={ref} className={className ?? "inline-block"}>
      {children ?? value}
    </span>
  );
}

/**
 * Counts up to `value` once when it scrolls into view. The server renders the final figure, so it is
 * right without script; a figure already on screen at load, or under reduced motion, never animates.
 */
export function CountUp({
  value,
  className,
  fromLoad = false,
}: {
  value: number;
  className?: string;
  /** Also count when the figure is already on screen at load (it sits inside an entrance animation). */
  fromLoad?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || value <= 0)
      return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!fromLoad && el.getBoundingClientRect().top < window.innerHeight)
      return;
    const fmt = (n: number) => n.toLocaleString("en-NG");
    let frame = 0;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      // Drop to 0 only once counting starts, so the real figure stays if the observer never fires.
      el.textContent = fmt(0);
      const start = performance.now();
      const draw = (now: number) => {
        const t = Math.min((now - start) / 1600, 1);
        el.textContent = fmt(Math.round(value * (1 - Math.pow(1 - t, 3))));
        if (t < 1) frame = requestAnimationFrame(draw);
      };
      frame = requestAnimationFrame(draw);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = fmt(value);
    };
  }, [value, fromLoad]);
  return (
    <span ref={ref} className={className}>
      {value.toLocaleString("en-NG")}
    </span>
  );
}
