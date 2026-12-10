"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

/**
 * Public-site scroll behaviour from the NACOS reference: the sticky header gains a shadow after a short
 * scroll, and a back-to-top button appears further down. Smooth scrolling respects reduced motion.
 */
export function ScrollEffects() {
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (y > 45) document.documentElement.dataset.scrolled = "";
      else delete document.documentElement.dataset.scrolled;
      setShowTop(y > 600);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      delete document.documentElement.dataset.scrolled;
    };
  }, []);
  return (
    <button
      type="button"
      aria-label="Back to top"
      tabIndex={showTop ? 0 : -1}
      aria-hidden={!showTop}
      onClick={() => {
        const reduce = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        document.getElementById("main")?.focus({ preventScroll: true });
      }}
      className={`fixed bottom-5 right-5 z-40 grid size-11 place-items-center rounded-full bg-primary text-white shadow-[0_10px_24px_-10px_rgb(168_54_26/0.8)] transition-[opacity,transform,background-color] duration-300 hover:bg-primary-dark ${showTop ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"}`}
    >
      <ArrowUp className="size-5" aria-hidden />
    </button>
  );
}
