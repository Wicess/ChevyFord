import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { parseUserAgent } from "@/lib/user-agent";
import { isBotUserAgent } from "@/lib/bot-detection";

function extractRefererDomain(ref: string | null): string | null {
  if (!ref) return null;
  try {
    return new URL(ref).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export const dynamic = "force-dynamic";

/**
 * Public campaign tracking redirect.
 *
 *   GET /r/<campaign-slug>?override=...   → records CampaignClick, sets the
 *   `amp_attr` cookie, then 302s to the campaign's destination URL with the
 *   campaign's UTM tags appended.
 *
 * Marketers send this short URL — never the destination URL directly.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const campaign = await db.campaign.findUnique({
    where: { slug },
    include: { promoter: true },
  });

  // Unknown / archived campaign → bounce home so the marketer still lands the user.
  if (!campaign || campaign.archived) {
    return NextResponse.redirect(new URL("/", req.url), { status: 302 });
  }

  const sessionId = req.cookies.get("amp_sid")?.value ?? null;
  const ua = parseUserAgent(req.headers.get("user-agent"));
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    null;
  const refererDomain = extractRefererDomain(req.headers.get("referer"));

  // Crawlers and link-preview bots (iMessage, Slack, WhatsApp unfurls) hit
  // shared links constantly; logging them would inflate clicks and cost a DB
  // write each. They still get the redirect.
  // Failures must never block the redirect.
  if (!isBotUserAgent(req.headers.get("user-agent"))) try {
    await db.campaignClick.create({
      data: {
        campaignId: campaign.id,
        sessionId,
        ip,
        country: req.headers.get("x-vercel-ip-country"),
        city: req.headers.get("x-vercel-ip-city"),
        device: ua.device,
        browser: ua.browser,
        os: ua.os,
        referer: req.headers.get("referer"),
        userAgent: req.headers.get("user-agent"),
      },
    });
  } catch {
    /* swallow */
  }

  // Build the destination URL with UTM tags appended.
  const destination = buildDestination(req, campaign);

  const res = NextResponse.redirect(destination, { status: 302 });

  // Stamp the attribution cookie so subsequent PageView hits + the eventual
  // order creation see the campaign as first-touch source.
  const attrPayload = {
    utmSource: campaign.utmSource,
    utmMedium: campaign.utmMedium,
    utmCampaign: campaign.utmCampaign ?? campaign.slug,
    utmContent: campaign.utmContent ?? undefined,
    utmTerm: campaign.utmTerm ?? undefined,
    campaignSlug: campaign.slug,
    promoterSlug: campaign.promoter?.slug ?? undefined,
    refererDomain: refererDomain ?? undefined,
    firstSeenAt: new Date().toISOString(),
  };
  const cleaned = Object.fromEntries(
    Object.entries(attrPayload).filter(([, v]) => v !== undefined && v !== null && v !== ""),
  );
  res.cookies.set("amp_attr", encodeURIComponent(JSON.stringify(cleaned)), {
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return res;
}

function buildDestination(req: NextRequest, campaign: {
  destination: string;
  slug: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
}): URL {
  // Allow relative paths like "/products/foo" or full URLs.
  const base =
    campaign.destination.startsWith("http://") || campaign.destination.startsWith("https://")
      ? campaign.destination
      : new URL(campaign.destination, req.nextUrl.origin).toString();

  const url = new URL(base);
  url.searchParams.set("utm_source", campaign.utmSource);
  url.searchParams.set("utm_medium", campaign.utmMedium);
  url.searchParams.set("utm_campaign", campaign.utmCampaign ?? campaign.slug);
  if (campaign.utmContent) url.searchParams.set("utm_content", campaign.utmContent);
  if (campaign.utmTerm) url.searchParams.set("utm_term", campaign.utmTerm);
  // Stamp the site markers too — PageTracker reads `amp_c` for the
  // first-touch cookie when someone shares the destination URL directly.
  url.searchParams.set("amp_c", campaign.slug);

  return url;
}
