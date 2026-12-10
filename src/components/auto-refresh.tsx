"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-renders a server page on an interval while the tab is visible. Poll fallback; no websocket dependency. */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => window.clearInterval(t);
  }, [router, seconds]);
  return null;
}
