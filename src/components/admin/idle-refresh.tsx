"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Auto-refreshes the page on an interval, but PAUSES when the tab is hidden or
 * after a period of no interaction, and resumes on focus/interaction. This is
 * the standing Neon/Vercel cost rule: an admin dashboard left open all day must
 * never keep the DB awake with a blind timer. Default: refresh every 30s, but
 * only while the tab is visible and there was interaction in the last 3 min.
 */
export function IdleRefresh({
  intervalMs = 30_000,
  idleAfterMs = 180_000,
}: {
  intervalMs?: number;
  idleAfterMs?: number;
}) {
  const router = useRouter();
  const lastActive = useRef(Date.now());

  useEffect(() => {
    const bump = () => {
      lastActive.current = Date.now();
    };
    const events: (keyof DocumentEventMap)[] = ["pointerdown", "keydown", "pointermove", "scroll"];
    events.forEach((e) => document.addEventListener(e, bump, { passive: true }));
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        lastActive.current = Date.now();
        router.refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return; // paused while hidden
      if (Date.now() - lastActive.current > idleAfterMs) return; // paused while idle
      router.refresh();
    }, intervalMs);

    return () => {
      events.forEach((e) => document.removeEventListener(e, bump));
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(id);
    };
  }, [router, intervalMs, idleAfterMs]);

  return null;
}
