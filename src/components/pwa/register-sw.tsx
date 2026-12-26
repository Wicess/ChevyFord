"use client";

import { useEffect } from "react";

/**
 * Registers the service worker after the page is interactive. Only in
 * production — a dev SW would cache Turbopack HMR assets and fight the dev
 * server. Silent on failure (optional-enhancement principle).
 */
export function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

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
