"use client";

import { useEffect } from "react";

/** Scrolls the element with this id into view once, e.g. the order a notification pointed at. */
export function ScrollToFocus({ id }: { id: string }) {
  useEffect(() => {
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    el.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "center",
    });
  }, [id]);
  return null;
}
