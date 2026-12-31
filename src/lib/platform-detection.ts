/**
 * Client-side platform detection. All exports are safe to call at module
 * scope — they no-op when navigator is undefined (SSR).
 *
 * The iOS detection deserves a note: starting iPadOS 13 Apple flipped iPads
 * to report `Macintosh` in the user-agent string to drive a "desktop-class"
 * web experience. The only reliable way to still identify them is the
 * combination of `MacIntel` + a touch-screen (maxTouchPoints > 1). Without
 * this check, ~10–20% of iOS visitors get the wrong install flow.
 */

export function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  if (/iphone|ipod/i.test(ua)) return true;
  // Classic iPad UA (pre iPadOS 13) — still common on older devices
  if (/ipad/i.test(ua)) return true;
  // iPadOS 13+ — reports as Macintosh, distinguishable only by touch points
  if (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) return true;
  return false;
}

export function isIosSafari(): boolean {
  if (!isIosDevice()) return false;
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  // Exclude in-app browsers (Chrome on iOS, Firefox on iOS, Edge on iOS)
  // that use WebKit under the hood but won't fire web push the same way.
  return /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
}

/**
 * In-app browser (embedded webview) detection — the biggest silent iOS install
 * leak. Instagram, TikTok, Facebook, Snapchat, Pinterest, X and similar open
 * links in a WKWebView that has NO Share → "Add to Home Screen" path, so an iOS
 * visitor arriving from social literally cannot install the PWA until they
 * reopen the page in real Safari. When this is true on iOS we show an "Open in
 * Safari to install" nudge instead of the (impossible) A2HS steps.
 */
export function isInAppBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (
    /(FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|Snapchat|Pinterest|Twitter|LinkedInApp|WhatsApp|GSA\/|OKApp|MicroMessenger)/i.test(
      ua,
    )
  ) {
    return true;
  }
  // iOS WKWebView fallback: WebKit, on iOS, with no "Safari" token and not
  // Chrome/Firefox/Edge for iOS (which DO support A2HS via their own share).
  return (
    isIosDevice() &&
    /AppleWebKit/i.test(ua) &&
    !/Safari/i.test(ua) &&
    !/CriOS|FxiOS|EdgiOS/i.test(ua)
  );
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(display-mode: standalone)").matches) return true;
  // Apple-specific standalone flag — set when the user opens the PWA from
  // their home screen on iOS.
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return Boolean(nav.standalone);
}

/**
 * Web push support requires a service worker registration AND PushManager.
 * iOS Safari < 16.4 lacks PushManager entirely; we treat those visitors as
 * "unsupported" and never try to subscribe.
 */
export function supportsWebPush(): boolean {
  if (typeof window === "undefined") return false;
  if (!("serviceWorker" in navigator)) return false;
  if (!("PushManager" in window)) return false;
  return true;
}
