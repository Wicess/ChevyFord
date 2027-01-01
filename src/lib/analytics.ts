import "server-only";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { isBotUserAgent, isImpossibleUaVersion, isOffMarketDirectHit } from "@/lib/bot-detection";
import { SITE_DOMAIN } from "@/lib/constants";

/** A referrer that points somewhere other than our own domain (so a genuine
 *  inbound click from Google/social/blog counts as a human signal). Internal
 *  navigations and empty referrers are treated as "no external referrer". */
function toExternalReferer(referrer: string | null | undefined): string | null {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    if (host === SITE_DOMAIN || host.endsWith(`.${SITE_DOMAIN}`)) return null;
    return referrer;
  } catch {
    return null;
  }
}

/**
 * Visitor / page-view analytics, stitched onto one Visitor row per durable
 * `amp_sid` cookie.
 *
 * Neon cost discipline, by design:
 *  · recording is driven by a CLIENT beacon on real navigation, so JS-less
 *    bots never reach Postgres; the UA check below drops the ones that do.
 *  · there are no background timers — the DB is only touched when a human is
 *    actually on the site, which is legitimate activity, not idle churn.
 *  · each view is one upsert + one insert; we never poll or re-read in a loop.
 */

const SESSION_COOKIE = "amp_sid";

export async function readSessionId(): Promise<string | null> {
  const c = await cookies();
  return c.get(SESSION_COOKIE)?.value ?? null;
}

export type GeoInfo = {
  city?: string | null;
  region?: string | null;
  country?: string | null;
  latitude?: string | null;
  longitude?: string | null;
};

const SESSION_GAP_MS = 30 * 60 * 1000; // 30 min idle → new session
/** Pages viewed before a flagged visitor is treated as a person. */
const HUMAN_PAGEVIEWS = 4;

/** Device / browser / OS from a user agent — coarse on purpose (WHAM parity). */
export function parseUserAgent(ua: string | null | undefined): { device: string; browser: string; os: string } {
  const s = (ua ?? "").toLowerCase();
  let device = "desktop";
  if (/ipad|tablet/.test(s)) device = "tablet";
  else if (/mobile|android|iphone|ipod/.test(s)) device = "mobile";
  let browser = "Other";
  if (/edg\//.test(s)) browser = "Edge";
  else if (/opr\/|opera/.test(s)) browser = "Opera";
  else if (/chrome|crios/.test(s)) browser = "Chrome";
  else if (/firefox|fxios/.test(s)) browser = "Firefox";
  else if (/safari/.test(s)) browser = "Safari";
  let os = "Other";
  if (/windows/.test(s)) os = "Windows";
  else if (/iphone|ipad|ipod/.test(s)) os = "iOS";
  else if (/android/.test(s)) os = "Android";
  else if (/mac os x|macintosh/.test(s)) os = "macOS";
  else if (/linux/.test(s)) os = "Linux";
  return { device, browser, os };
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

function pickUtm(path: string, name: string): string | undefined {
  try {
    const v = new URL(path, "https://placeholder.invalid").searchParams.get(name);
    return v ? v.slice(0, 80) : undefined;
  } catch {
    return undefined;
  }
}

/** Record a page view for the current session. No-ops for bots and missing
 *  sessions. Safe to call from `after()` — it swallows its own errors so a
 *  tracking hiccup never surfaces to the visitor. */
export async function recordPageView(input: {
  path: string;
  referrer?: string | null;
  userAgent?: string | null;
  geo?: GeoInfo;
}): Promise<void> {
  try {
    const sessionId = await readSessionId();
    if (!sessionId) return;
    // Self-identified crawlers / scripts are dropped before any write.
    if (isBotUserAgent(input.userAgent)) return;

    // Fleet fingerprints (datacenter scrapers): flagged bot-until-proven-human.
    // Any external referrer this hit is a human signal that clears the flag.
    const externalReferer = toExternalReferer(input.referrer);
    const suspicious =
      isImpossibleUaVersion(input.userAgent) ||
      isOffMarketDirectHit({ country: input.geo?.country, externalReferer });

    const now = new Date();
    const ua = parseUserAgent(input.userAgent);
    const refDomain = externalReferer ? hostOf(externalReferer) : null;
    const utm = (name: string) => pickUtm(input.path, name);
    const utmSource = utm("utm_source");
    const utmMedium = utm("utm_medium");
    const utmCampaign = utm("utm_campaign");
    const page = input.path.slice(0, 512);

    const existing = await db.visitor.findUnique({
      where: { sessionId },
      select: { id: true, lastSeenAt: true, pageviews: true, isBot: true },
    });

    let visitorId: string;
    if (!existing) {
      // First-ever hit for this session: first-touch attribution is captured
      // here, once, and never overwritten.
      const created = await db.visitor.create({
        data: {
          sessionId,
          userAgent: input.userAgent ?? null,
          ipCity: input.geo?.city ?? null,
          ipRegion: input.geo?.region ?? null,
          ipCountry: input.geo?.country ?? null,
          ipLatitude: input.geo?.latitude ?? null,
          ipLongitude: input.geo?.longitude ?? null,
          isBot: suspicious,
          device: ua.device,
          browser: ua.browser,
          os: ua.os,
          firstReferer: externalReferer,
          firstRefererDomain: refDomain,
          firstUtmSource: utmSource,
          firstUtmMedium: utmMedium,
          firstUtmCampaign: utmCampaign,
          firstUtmTerm: utm("utm_term"),
          firstUtmContent: utm("utm_content"),
          firstLandingPage: page,
          lastReferer: externalReferer,
          lastRefererDomain: refDomain,
          lastUtmSource: utmSource,
          lastUtmMedium: utmMedium,
          lastUtmCampaign: utmCampaign,
          lastPage: page,
          pageviews: 1,
          sessionCount: 1,
          firstSeenAt: now,
          lastSeenAt: now,
        },
        select: { id: true },
      });
      visitorId = created.id;
    } else {
      const isNewSession = now.getTime() - existing.lastSeenAt.getTime() >= SESSION_GAP_MS;
      const pageviews = existing.pageviews + 1;
      // Browsing past the crawl-depth threshold is a human signal too.
      const clearBot = existing.isBot && (!!externalReferer || pageviews >= HUMAN_PAGEVIEWS);
      await db.visitor.update({
        where: { id: existing.id },
        data: {
          lastSeenAt: now,
          lastPage: page,
          pageviews: { increment: 1 },
          ...(isNewSession ? { sessionCount: { increment: 1 } } : {}),
          device: ua.device,
          browser: ua.browser,
          os: ua.os,
          // Backfill geo once we learn it (edge headers are present on real hits).
          ...(input.geo?.city ? { ipCity: input.geo.city } : {}),
          ...(input.geo?.region ? { ipRegion: input.geo.region } : {}),
          ...(input.geo?.country ? { ipCountry: input.geo.country } : {}),
          ...(input.geo?.latitude ? { ipLatitude: input.geo.latitude } : {}),
          ...(input.geo?.longitude ? { ipLongitude: input.geo.longitude } : {}),
          // Last-touch: only a real new source replaces it, never internal nav.
          ...(externalReferer ? { lastReferer: externalReferer, lastRefererDomain: refDomain } : {}),
          ...(utmSource ? { lastUtmSource: utmSource, lastUtmMedium: utmMedium ?? null, lastUtmCampaign: utmCampaign ?? null } : {}),
          // A human signal clears the fleet flag; we never re-flag a cleared one.
          ...(clearBot ? { isBot: false } : {}),
        },
      });
      visitorId = existing.id;
    }

    await db.pageView.create({
      data: {
        visitorId,
        path: input.path.slice(0, 512),
        referrer: input.referrer?.slice(0, 512) ?? null,
      },
    });
  } catch {
    /* analytics must never break a page */
  }
}

/** Attach an email to the session's Visitor row (checkout / newsletter / chat).
 *  This is the link that lets chat + CRM recognise a returning anonymous
 *  visitor. One cheap update; no-op without a session. */
export async function linkVisitorEmail(sessionId: string | null, email: string): Promise<void> {
  const clean = email.trim().toLowerCase();
  if (!sessionId || !clean.includes("@")) return;
  try {
    // Identifying by email is a definitive human signal — clear any bot flag.
    await db.visitor.updateMany({ where: { sessionId }, data: { email: clean, isBot: false } });
  } catch {
    /* best effort */
  }
}

export type VisitorMilestone = "newsletter" | "pwa-install" | "pwa-uninstall" | "push-subscribe" | "order";

/**
 * Stamp a milestone on the session's Visitor row — newsletter signup, app
 * install/uninstall, push opt-in, order. First-time stamps are kept (the date
 * someone first subscribed shouldn't move); orders also bump the count.
 * Best effort and a no-op without a session or visitor row.
 */
export async function markVisitorMilestone(sessionId: string | null, milestone: VisitorMilestone): Promise<void> {
  if (!sessionId) return;
  const now = new Date();
  try {
    const v = await db.visitor.findUnique({
      where: { sessionId },
      select: { id: true, newsletterSubAt: true, pwaInstalledAt: true, pushSubscribedAt: true, firstOrderAt: true },
    });
    if (!v) return;
    const data =
      milestone === "newsletter"
        ? { newsletterSubAt: v.newsletterSubAt ?? now }
        : milestone === "pwa-install"
          ? { pwaInstalledAt: v.pwaInstalledAt ?? now, pwaUninstalledAt: null }
          : milestone === "pwa-uninstall"
            ? { pwaUninstalledAt: now }
            : milestone === "push-subscribe"
              ? { pushSubscribedAt: v.pushSubscribedAt ?? now }
              : { firstOrderAt: v.firstOrderAt ?? now, orderCount: { increment: 1 } };
    // Every milestone is a definitive human signal.
    await db.visitor.update({ where: { id: v.id }, data: { ...data, isBot: false } });
  } catch {
    /* best effort */
  }
}
