"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Re-renders a server page on an interval while the tab is visible (poll fallback; no websocket dependency).
 * It holds off while someone is acting, so cards never reorder under a pointer or keyboard focus: no refresh
 * while a control inside the page has focus, while the pointer is over the page content, or within 10 seconds
 * of a tap, click or key press. The next quiet tick catches up.
 */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    let lastInput = 0;
    let pointerInside = false;
    const main = document.getElementById("main");
    const touch = () => {
      lastInput = Date.now();
    };
    const enter = () => {
      pointerInside = true;
    };
    const leave = () => {
      pointerInside = false;
    };
    window.addEventListener("pointerdown", touch, { passive: true });
    window.addEventListener("keydown", touch);
    main?.addEventListener("pointerenter", enter);
    main?.addEventListener("pointerleave", leave);
    const t = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const active = document.activeElement;
      const focusedControl =
        !!active &&
        active !== document.body &&
        !!main?.contains(active) &&
        active.matches(
          "button, input, select, textarea, summary, a, [tabindex]",
        );
      const hoveringWithMouse =
        pointerInside && window.matchMedia("(hover: hover)").matches;
      if (
        focusedControl ||
        hoveringWithMouse ||
        Date.now() - lastInput < 10_000
      )
        return;
      router.refresh();
    }, seconds * 1000);
    return () => {
      window.clearInterval(t);
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", touch);
      main?.removeEventListener("pointerenter", enter);
      main?.removeEventListener("pointerleave", leave);
    };
  }, [router, seconds]);
  return null;
}
