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

export type GeoInfo = { city?: string | null; region?: string | null; country?: string | null };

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
    const visitor = await db.visitor.upsert({
      where: { sessionId },
      create: {
        sessionId,
        userAgent: input.userAgent ?? null,
        ipCity: input.geo?.city ?? null,
        ipRegion: input.geo?.region ?? null,
        ipCountry: input.geo?.country ?? null,
        isBot: suspicious,
        firstSeenAt: now,
        lastSeenAt: now,
      },
      update: {
        lastSeenAt: now,
        // Backfill geo once we learn it (edge headers are present on real hits).
        ...(input.geo?.city ? { ipCity: input.geo.city } : {}),
        ...(input.geo?.region ? { ipRegion: input.geo.region } : {}),
        ...(input.geo?.country ? { ipCountry: input.geo.country } : {}),
        // A human signal clears the fleet flag; we never re-flag a cleared one.
        ...(externalReferer ? { isBot: false } : {}),
      },
      select: { id: true },
    });

    await db.pageView.create({
      data: {
        visitorId: visitor.id,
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
