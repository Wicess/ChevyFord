import { NextResponse, type NextRequest } from "next/server";
import { SITE_DOMAIN } from "@/lib/constants";

/**
 * Edge middleware. Keeps the index clean across hosts: any host that isn't the
 * canonical domain — Vercel preview deploys (*.vercel.app) and future backup
 * domains — gets X-Robots-Tag: noindex, so only the real domain is indexed
 * while every host still serves normally. No DB, no secrets; pure host check.
 *
 * TODO (step 23/24): once Upstash + the live/backup domains are provisioned,
 * add the DeletedSlug → 410 Gone edge check here (mirrored to Upstash for an
 * edge-readable lookup) and any 301s for removed URLs that had traffic.
 */
export function middleware(req: NextRequest) {
  const res = NextResponse.next();

  const host = req.headers.get("host")?.split(":")[0]?.toLowerCase() ?? "";
  const isLocal = host === "localhost" || host === "127.0.0.1" || host.endsWith(".local");
  const isCanonical = host === SITE_DOMAIN.toLowerCase();

  if (host && !isLocal && !isCanonical) {
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return res;
}

export const config = {
  // Run on pages, not on static assets / image files.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|.*\\.(?:png|jpg|jpeg|webp|svg|ico|txt|xml|webmanifest)$).*)"],
};
