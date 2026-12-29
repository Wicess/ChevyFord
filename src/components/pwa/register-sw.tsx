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
      // If a leftover SW is actually controlling THIS page, the CSS/JS that
      // already rendered came from its stale cache. Unregistering alone won't
      // fix the current paint — the page must reload (now SW-free) once.
      const hadController = !!navigator.serviceWorker.controller;
      Promise.all([
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => {}),
        "caches" in window
          ? caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).catch(() => {})
          : Promise.resolve(),
      ]).then(() => {
        if (hadController && !sessionStorage.getItem("amp-sw-cleared")) {
          // One-shot guard so we never loop.
          sessionStorage.setItem("amp-sw-cleared", "1");
          window.location.reload();
        }
      });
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
