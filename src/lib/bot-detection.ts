/**
 * Heuristic bot detection for visitor analytics. Ported from WHAM, adapted to
 * AMP Direct (a US-only Chevy/Ford parts store).
 *
 * Two layers:
 *  1. UA tokens — self-identified crawlers / scripts (Googlebot, python-requests,
 *     headless Chrome, …). These never get a Visitor row at all (cheapest for
 *     Neon — they're dropped before any write).
 *  2. Fleet fingerprints — the pattern seen in production: rotating datacenter
 *     fleets that arrive direct (no referrer), view one page with a fresh cookie
 *     and never cart or order. Treated as bot-until-proven-human: the flag is
 *     cleared the moment the visitor does anything human (identifies by email,
 *     carts, or browses past the pageview threshold).
 *
 * The flag only affects what the admin dashboard shows by default — rows are
 * never blocked from tracking or deleted.
 */

const BOT_UA_TOKENS = [
  "bot",
  "crawler",
  "spider",
  "crawling",
  "headless",
  "lighthouse",
  "slurp",
  "bingpreview",
  "facebookexternalhit",
  "python",
  "curl/",
  "wget/",
  "axios/",
  "go-http-client",
  "java/",
  "okhttp",
  "phantomjs",
  "puppeteer",
  "playwright",
  "scrapy",
  "httpclient",
  "dataprovider",
  "fetcher",
  "monitor",
  "scan",
];

/** Self-identified crawler / script user agent. */
export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  const ua = userAgent.toLowerCase();
  return BOT_UA_TOKENS.some((t) => ua.includes(t));
}

/**
 * The datacenter-fleet fingerprint: desktop Linux Chrome with no external
 * referrer. Applied on a visitor's FIRST hit only — human signals clear it.
 * (Requires parsed UA fields; wired where available.)
 */
export function isBotFleetFingerprint(input: {
  os: string | null | undefined;
  browser: string | null | undefined;
  device: string | null | undefined;
  externalReferer: string | null | undefined;
}): boolean {
  return (
    input.os === "Linux" &&
    input.browser === "Chrome" &&
    input.device !== "mobile" &&
    input.device !== "tablet" &&
    !input.externalReferer
  );
}

/**
 * Impossible client fingerprint: a browser/OS pairing that cannot exist on a
 * real device. Safari ships only on Apple's own systems, so "Safari on Android /
 * Windows / Linux" is always a spoofed user-agent — the signature of a scraper
 * fleet with a fresh cookie each hit.
 */
export function isImpossibleClient(input: {
  browser: string | null | undefined;
  os: string | null | undefined;
}): boolean {
  return (
    input.browser === "Safari" &&
    (input.os === "Android" || input.os === "Windows" || input.os === "Linux")
  );
}

/**
 * Impossible version pairing in a raw user-agent: an iPhone/iPad claiming an old
 * iOS with a much newer Safari ("iPhone OS 11_0 … Version/26.5"). Safari's
 * version tracks iOS, so that device cannot exist — it's a scraper rotating old
 * UA strings. (From iOS 26 Apple freezes the OS token at 18_x, so OS 18+ with
 * Safari 26 is a real new iPhone and is left alone.)
 */
export function isImpossibleUaVersion(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  const os = userAgent.match(/(?:iPhone|iPad|iPod)[^)]*?OS (\d+)_/);
  const safari = userAgent.match(/Version\/(\d+)/);
  if (!os || !safari) return false;
  const iosMajor = Number(os[1]);
  return iosMajor < 18 && Number(safari[1]) > iosMajor + 1;
}

/**
 * A first hit from OUTSIDE the US with no external referrer. AMP Direct is
 * US-only (buyers are US-based; ships to all 50 states). In practice every such
 * session arrives direct, views one page and never carts or orders. Treated as
 * bot-until-proven-human: a real visitor clears the flag the instant they browse
 * past the threshold, add to cart, or identify by email. A non-US visitor who
 * arrived from a search engine keeps their referrer and is NOT flagged, so
 * genuine international blog readers are left alone.
 */
export function isOffMarketDirectHit(input: {
  country: string | null | undefined;
  externalReferer: string | null | undefined;
}): boolean {
  const cc = input.country?.toUpperCase();
  return !!cc && cc !== "US" && !input.externalReferer;
}

/** Threshold past which sustained browsing clears the fleet flag. */
export const HUMAN_PAGEVIEW_THRESHOLD = 4;
