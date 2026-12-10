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
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "li" | "ul";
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
    <Tag ref={ref as never} className={className} style={style}>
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
