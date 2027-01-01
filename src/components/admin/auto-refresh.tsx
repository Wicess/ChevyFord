"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps a dynamic admin page showing current data without a hard reload.
 *
 * `export const dynamic = "force-dynamic"` only guarantees the SERVER re-renders;
 * it says nothing about the client. Next's App Router keeps its own Router Cache
 * of RSC payloads, so navigating back to a page — or leaving a tab open — can
 * keep showing a payload fetched minutes ago. That is why the Visitors page
 * needed a hard refresh to show recent hits: the server was fine, the client was
 * replaying a cached render.
 *
 * `router.refresh()` re-fetches the RSC payload and reconciles in place, keeping
 * scroll position and open <details> state. It refreshes when the page is
 * BOTH visible AND recently interacted with, plus on focus/visibility return.
 *
 * The "recently interacted with" gate matters for cost: each refresh re-runs the
 * page's server queries, which wakes the Neon database. An operator who leaves
 * the Visitors page open on a second monitor all day would otherwise pin the
 * database awake (a query every interval → it never scales to zero). So when
 * nobody has touched the tab for `idleAfterSeconds` (1 minute by default),
 * refreshing stops and the database is allowed to suspend; the very next mouse
 * move, key, tab switch or window focus wakes it straight back up and pulls
 * current data.
 *
 * Deliberately not used on the storefront — this exists to keep an operator's
 * dashboard honest, not to add background traffic to customer pages.
 */
export function AutoRefresh({
  /** Seconds between background refreshes while the operator is active. */
  intervalSeconds = 45,
  /** Stop refreshing after this many seconds without any interaction. */
  idleAfterSeconds = 60,
}: {
  intervalSeconds?: number;
  idleAfterSeconds?: number;
}) {
  const router = useRouter();
  // Throttle: a tab switch plus a focus event fire together, and the interval
  // may land in the same instant. One refresh per window is plenty.
  const lastRef = useRef(0);
  // Last time the operator actually did something in this tab.
  const lastActivityRef = useRef(Date.now());

  useEffect(() => {
    const MIN_GAP_MS = 3000;
    const idleMs = Math.max(30, idleAfterSeconds) * 1000;

    const markActive = () => {
      lastActivityRef.current = Date.now();
    };

    const refresh = () => {
      const now = Date.now();
      if (now - lastRef.current < MIN_GAP_MS) return;
      lastRef.current = now;
      router.refresh();
    };

    const tick = () => {
      // No point querying while the tab is hidden, and no point while the
      // operator has walked away — either way, let the database sleep.
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastActivityRef.current > idleMs) return;
      refresh();
    };

    const id = window.setInterval(tick, Math.max(5, intervalSeconds) * 1000);

    // Coming back to the tab counts as activity AND deserves an instant refresh.
    const onWake = () => {
      if (document.visibilityState === "visible") {
        markActive();
        refresh();
      }
    };

    const ACTIVITY = ["mousedown", "keydown", "scroll", "touchstart", "wheel", "mousemove"];
    ACTIVITY.forEach((e) => window.addEventListener(e, markActive, { passive: true }));
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    return () => {
      window.clearInterval(id);
      ACTIVITY.forEach((e) => window.removeEventListener(e, markActive));
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
    };
  }, [router, intervalSeconds, idleAfterSeconds]);

  return null;
}
