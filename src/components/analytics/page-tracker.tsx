"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const ATTR_COOKIE = "amp_attr";
const ATTR_MAX_AGE_DAYS = 30;

/**
 * First-touch attribution, written once per 30 days into `amp_attr`. Checkout
 * reads it (lib/order-attribution.ts) to stamp source/UTM/campaign/promoter on
 * the order. Sticky: the first visit that carries anything useful wins, so a
 * later direct visit never overwrites the campaign that brought the buyer in.
 * Pure cookie work — no request, no DB write.
 */
function captureAttribution(pathname: string) {
  if (document.cookie.split("; ").some((r) => r.startsWith(`${ATTR_COOKIE}=`))) return;
  const url = new URL(window.location.href);
  const q = url.searchParams;
  let refererDomain: string | undefined;
  try {
    if (document.referrer) {
      const ref = new URL(document.referrer);
      if (ref.hostname !== url.hostname) refererDomain = ref.hostname;
    }
  } catch {
    /* ignore */
  }
  const payload: Record<string, string | undefined> = {
    utmSource: q.get("utm_source") ?? undefined,
    utmMedium: q.get("utm_medium") ?? undefined,
    utmCampaign: q.get("utm_campaign") ?? undefined,
    utmContent: q.get("utm_content") ?? undefined,
    utmTerm: q.get("utm_term") ?? undefined,
    campaignSlug: q.get("amp_c") ?? undefined,
    promoterSlug: q.get("amp_p") ?? undefined,
    refererDomain,
  };
  const cleaned = Object.fromEntries(
    Object.entries(payload).filter(([, v]) => v).map(([k, v]) => [k, v!.slice(0, 120)]),
  );
  if (Object.keys(cleaned).length === 0) return;
  cleaned.entryPage = pathname;
  cleaned.firstSeenAt = new Date().toISOString();
  const expires = new Date(Date.now() + ATTR_MAX_AGE_DAYS * 86400 * 1000).toUTCString();
  document.cookie = `${ATTR_COOKIE}=${encodeURIComponent(JSON.stringify(cleaned))}; Expires=${expires}; Path=/; SameSite=Lax`;
}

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
    try {
      captureAttribution(pathname);
    } catch {
      /* cookies blocked — attribution is best effort */
    }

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
