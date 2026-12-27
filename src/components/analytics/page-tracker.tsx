"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Fires one page-view beacon per real navigation. Deduped so a re-render or a
 * repeated path doesn't double-count, and never fires on /admin. Uses
 * sendBeacon (survives unload, fire-and-forget) with a fetch+keepalive
 * fallback. No polling, no timers — one POST per actual page change.
 *
 * Reads window.location.search directly (not useSearchParams) so the component
 * needs no Suspense boundary and doesn't force pages to render dynamically —
 * while still capturing UTM params for email-campaign attribution.
 */
export function PageTracker() {
  const pathname = usePathname();
  const lastSent = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;

    const key = pathname + (window.location.search || "");
    if (lastSent.current === key) return;
    lastSent.current = key;

    const payload = JSON.stringify({
      path: key,
      referrer: document.referrer || undefined,
    });

    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon("/api/track", new Blob([payload], { type: "application/json" }));
      } else {
        void fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        });
      }
    } catch {
      /* best effort */
    }
  }, [pathname]);

  return null;
}
