/**
 * Order source attribution.
 *
 * Reads the `amp_attr` cookie (set by PageTracker on the first useful visit, or by the
 * /r/[slug] redirect handler in Step 11) and combines it with the PageView log
 * for this session to produce a classified channel/source verdict that gets
 * stamped onto the Order at checkout time.
 *
 * The helper is intentionally tolerant — if any field is missing it falls back
 * gracefully rather than failing the order.
 */

import { db } from "./db";

export type AttrCookie = {
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  utmTerm?: string | null;
  campaignSlug?: string | null;
  promoterSlug?: string | null;
  entryPage?: string | null;
  refererDomain?: string | null;
  firstSeenAt?: string | null;
};

export type Channel =
  | "campaign"
  | "paid"
  | "social"
  | "email"
  | "organic"
  | "ai"
  | "referral"
  | "direct"
  | "internal"
  | "unknown";

export type AttributionVerdict = "high-confidence" | "best-guess" | "unknown";

export type ResolvedAttribution = {
  channel: Channel;
  source: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  campaignId: string | null;
  campaignSnapshotName: string | null;
  promoterId: string | null;
  promoterSnapshotName: string | null;
  entryPage: string | null;
  refererDomain: string | null;
  pageViewCount: number;
  timeOnSiteSeconds: number | null;
  attributionVerdict: AttributionVerdict;
};

const SEARCH_ENGINES = ["google", "bing", "yahoo", "duckduckgo", "ecosia", "brave"];
// AI answer engines (ChatGPT, Perplexity, Gemini, Copilot, Claude, …). When a
// user clicks a cited link, these send their own host as the referrer. Checked
// BEFORE the search/social lists below because several live under a search
// domain (gemini.google.com, edgeservices.bing.com) and would otherwise be
// miscounted as "organic". Referrer-less AI visits (ChatGPT often strips it)
// still land in "direct" — the web can't attribute those to anyone.
// NOTE: a sibling copy lives in analyticsAggregations.ts (classifyDomain) —
// keep both lists in sync.
const AI_ENGINES = [
  "chatgpt.com",
  "chat.openai.com",
  "openai.com",
  "perplexity.ai",
  "gemini.google.com",
  "bard.google.com",
  "copilot.microsoft.com",
  "edgeservices.bing.com",
  "claude.ai",
  "you.com",
  "poe.com",
  "grok.com",
  "x.ai",
  "meta.ai",
];
const SOCIAL_DOMAINS = [
  "instagram.com",
  "facebook.com",
  "m.facebook.com",
  "tiktok.com",
  "twitter.com",
  "x.com",
  "reddit.com",
  "youtube.com",
  "linkedin.com",
  "pinterest.com",
  "snapchat.com",
];
const SOCIAL_KEYWORDS = ["instagram", "facebook", "tiktok", "twitter", "x", "reddit", "youtube", "snapchat", "ig", "fb"];

export function parseAttrCookie(raw: string | undefined | null): AttrCookie | null {
  if (!raw) return null;
  try {
    const json = JSON.parse(decodeURIComponent(raw));
    if (!json || typeof json !== "object") return null;
    return json as AttrCookie;
  } catch {
    return null;
  }
}

export function classifyChannel(input: {
  utmSource: string | null;
  utmMedium: string | null;
  campaignSlug: string | null;
  refererDomain: string | null;
  ownHost?: string | null;
}): { channel: Channel; source: string | null } {
  const { utmSource, utmMedium, campaignSlug, refererDomain, ownHost } = input;
  const med = (utmMedium ?? "").toLowerCase();
  const src = (utmSource ?? "").toLowerCase();

  if (campaignSlug) {
    return { channel: "campaign", source: src || campaignSlug };
  }
  if (["cpc", "ppc", "paid", "paidsearch", "paid-search", "display", "retargeting"].includes(med)) {
    return { channel: "paid", source: src || refererDomain };
  }
  if (med === "email" || src === "newsletter" || src === "resend") {
    return { channel: "email", source: src || "newsletter" };
  }
  if (med === "social" || SOCIAL_KEYWORDS.includes(src)) {
    return { channel: "social", source: src || refererDomain };
  }
  if (refererDomain) {
    // AI engines first — some sit under a search host and would otherwise be
    // read as organic (gemini.google.com → "google", edgeservices.bing.com).
    if (AI_ENGINES.some((d) => refererDomain === d || refererDomain.endsWith(`.${d}`) || refererDomain.endsWith(d))) {
      return { channel: "ai", source: refererDomain };
    }
    if (SOCIAL_DOMAINS.some((d) => refererDomain.endsWith(d))) {
      return { channel: "social", source: refererDomain };
    }
    if (SEARCH_ENGINES.some((e) => refererDomain.includes(e))) {
      return { channel: med === "organic" || !med ? "organic" : "paid", source: refererDomain };
    }
    if (ownHost && refererDomain.endsWith(ownHost)) {
      return { channel: "internal", source: refererDomain };
    }
    return { channel: "referral", source: refererDomain };
  }
  if (med === "organic") {
    return { channel: "organic", source: src || null };
  }
  return { channel: "direct", source: src || null };
}

export function deriveVerdict(input: {
  utmSource: string | null;
  campaignSlug: string | null;
  refererDomain: string | null;
}): AttributionVerdict {
  if (input.campaignSlug || input.utmSource) return "high-confidence";
  if (input.refererDomain) return "best-guess";
  return "unknown";
}

/**
 * Resolve the attribution snapshot to stamp on a new Order.
 * Safe to call without a sessionId — it just returns a "direct/unknown" record.
 */
export async function resolveAttribution(opts: {
  sessionId: string | null;
  attrCookieRaw?: string | null;
  ownHost?: string | null;
}): Promise<ResolvedAttribution> {
  const { sessionId, attrCookieRaw, ownHost } = opts;
  const attr = parseAttrCookie(attrCookieRaw);

  // PageView aggregates for this session
  let pageViewCount = 0;
  let timeOnSiteSeconds: number | null = null;
  let entryPage = attr?.entryPage ?? null;
  let refererDomain = attr?.refererDomain ?? null;

  if (sessionId) {
    // AMPD: page views hang off the Visitor row for this amp_sid cookie.
    const views = await db.pageView.findMany({
      where: { visitor: { sessionId } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true, path: true, referrer: true },
    });
    pageViewCount = views.length;
    if (views.length > 0) {
      const first = views[0];
      const last = views[views.length - 1];
      timeOnSiteSeconds = Math.max(
        0,
        Math.floor((last.createdAt.getTime() - first.createdAt.getTime()) / 1000),
      );
      entryPage = entryPage ?? first.path;
      refererDomain = refererDomain ?? hostOf(first.referrer);
    }
  }

  // Resolve campaign + promoter from slugs (if any)
  let campaignId: string | null = null;
  let campaignSnapshotName: string | null = null;
  let promoterId: string | null = null;
  let promoterSnapshotName: string | null = null;

  if (attr?.campaignSlug) {
    const campaign = await db.campaign.findUnique({
      where: { slug: attr.campaignSlug },
      include: { promoter: true },
    });
    if (campaign) {
      campaignId = campaign.id;
      campaignSnapshotName = campaign.name;
      if (campaign.promoter) {
        promoterId = campaign.promoter.id;
        promoterSnapshotName = campaign.promoter.name;
      }
    }
  }
  if (!promoterId && attr?.promoterSlug) {
    const promoter = await db.promoter.findUnique({ where: { slug: attr.promoterSlug } });
    if (promoter) {
      promoterId = promoter.id;
      promoterSnapshotName = promoter.name;
    }
  }

  const utmSource = attr?.utmSource ?? null;
  const utmMedium = attr?.utmMedium ?? null;
  const utmCampaign = attr?.utmCampaign ?? null;
  const utmContent = attr?.utmContent ?? null;
  const utmTerm = attr?.utmTerm ?? null;
  const campaignSlug = attr?.campaignSlug ?? null;

  const { channel, source } = classifyChannel({
    utmSource,
    utmMedium,
    campaignSlug,
    refererDomain,
    ownHost,
  });

  const attributionVerdict = deriveVerdict({ utmSource, campaignSlug, refererDomain });

  return {
    channel,
    source,
    utmSource,
    utmMedium,
    utmCampaign,
    utmContent,
    utmTerm,
    campaignId,
    campaignSnapshotName,
    promoterId,
    promoterSnapshotName,
    entryPage,
    refererDomain,
    pageViewCount,
    timeOnSiteSeconds,
    attributionVerdict,
  };
}

export const CHANNEL_META: Record<Channel, { label: string; tone: string }> = {
  campaign: { label: "Campaign", tone: "bg-rose-100 text-rose-700 border-rose-200" },
  paid: { label: "Paid", tone: "bg-orange-100 text-orange-700 border-orange-200" },
  social: { label: "Social", tone: "bg-pink-100 text-pink-700 border-pink-200" },
  email: { label: "Email", tone: "bg-sky-100 text-sky-700 border-sky-200" },
  organic: { label: "Organic", tone: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  ai: { label: "AI", tone: "bg-indigo-100 text-indigo-700 border-indigo-200" },
  referral: { label: "Referral", tone: "bg-amber-100 text-amber-700 border-amber-200" },
  direct: { label: "Direct", tone: "bg-zinc-100 text-zinc-700 border-zinc-200" },
  internal: { label: "Internal", tone: "bg-slate-100 text-slate-700 border-slate-200" },
  unknown: { label: "Unknown", tone: "bg-zinc-100 text-zinc-500 border-zinc-200" },
};

export const CHANNELS: Channel[] = [
  "campaign",
  "paid",
  "social",
  "email",
  "organic",
  "ai",
  "referral",
  "direct",
  "internal",
  "unknown",
];

/** Hostname of a referrer URL, or null (internal/invalid/empty). */
function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}
