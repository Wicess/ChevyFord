"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Remembers the window scroll position for a list page, keyed by its full URL
 * (path + query), so returning to the same filtered view — via the browser Back
 * button or router.back() after editing an item — lands you exactly where you
 * left off instead of jumping to the top.
 *
 * Why this is needed on top of Next's built-in restoration: the admin lists are
 * `force-dynamic`, so a back-navigation refetches the RSC payload. Next tries to
 * restore scroll before that content has painted, so the page is still short and
 * it lands near the top. This saves the position continuously and re-applies it
 * across a few animation frames until the content has grown back to full height.
 */
export function ListScrollRestore() {
  const pathname = usePathname();

  useEffect(() => {
    // Key by the live URL (path + query). Read it from `window` rather than
    // useSearchParams so this can mount on statically-generated storefront pages
    // too, without forcing them into dynamic rendering. Re-runs on nav.
    const key = `amp-scroll:${window.location.pathname}${window.location.search}`;
    let cancelled = false;

    // Restore — retry across frames because the list may not be painted (and the
    // page not yet tall enough to scroll) on the first tick after a back-nav.
    let target = 0;
    try {
      target = parseInt(sessionStorage.getItem(key) ?? "0", 10) || 0;
    } catch {
      /* sessionStorage blocked (private mode) — just skip restore */
    }
    if (target > 0) {
      let tries = 0;
      const restore = () => {
        if (cancelled) return;
        window.scrollTo(0, target);
        tries++;
        // Keep trying until we actually reach it (content tall enough) or give up.
        if (Math.abs(window.scrollY - target) > 2 && tries < 30) {
          requestAnimationFrame(restore);
        }
      };
      requestAnimationFrame(restore);
    }

    // Save the position as the operator scrolls (throttled to one write per frame)
    // and whenever the page is hidden or navigated away from.
    let ticking = false;
    const save = () => {
      try {
        sessionStorage.setItem(key, String(window.scrollY));
      } catch {
        /* ignore */
      }
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        save();
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", save);
    return () => {
      cancelled = true;
      save();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", save);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return null;
}
