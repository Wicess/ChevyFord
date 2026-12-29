"use client";

import { useEffect } from "react";

/**
 * Registers the service worker after the page is interactive. Only in
 * production — a dev SW would cache Turbopack HMR assets and fight the dev
 * server. Silent on failure (optional-enhancement principle).
 */
export function RegisterSW() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    // In dev, a left-over *production* service worker keeps serving the cached
    // app shell (stale JS/CSS/HTML) — which makes edits look like they never
    // shipped. So outside production we proactively unregister any SW and wipe
    // its caches instead of registering one.
    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((r) => r.unregister());
      });
      if ("caches" in window) {
        caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
      }
      return;
    }

    const onLoad = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* no-op: PWA is an enhancement, never a hard dependency */
      });
    };

    window.addEventListener("load", onLoad);
    return () => window.removeEventListener("load", onLoad);
  }, []);

  return null;
}
