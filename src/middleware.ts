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
  const { pathname } = req.nextUrl;

  // ── Cheap admin gate (edge, no DB) ──────────────────────────────────────
  // Presence check only: redirect to the login page when there's no session
  // cookie at all. Real role/area enforcement is done in the admin layout
  // (requireAdmin + canAccessAdminPath) which can read the DB/session. This
  // just avoids rendering the admin shell for logged-out visitors.
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const hasSession =
      req.cookies.has("authjs.session-token") ||
      req.cookies.has("__Secure-authjs.session-token");
    if (!hasSession) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/login";
      url.searchParams.set("from", pathname);
      return NextResponse.redirect(url);
    }
  }

  const res = NextResponse.next();

  // ── Durable anonymous session id ────────────────────────────────────────
  // The stable key behind chat identity, cart stitching and visitor analytics.
  // Set once and refreshed on each visit (180-day rolling). httpOnly: only the
  // server reads it; the browser just carries it on same-origin fetches.
  const existing = req.cookies.get("amp_sid")?.value;
  const sid = existing && existing.length >= 8 ? existing : crypto.randomUUID();
  res.cookies.set("amp_sid", sid, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 180,
  });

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
