import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Admin deep-link sign-in tokens. These power the "tap an ntfy/Telegram
 * notification and land straight in the admin panel, already signed in" flow:
 * each owner alert carries a link whose token both PROVES it was minted by this
 * server (HMAC-SHA256 over AUTH_SECRET) and PINS the exact admin user it signs
 * in as, plus the admin path to open.
 *
 * Why this is safe enough to hand an admin session:
 *   • The token is bound to one user id — it can never escalate to a different
 *     account, and verification re-checks that the user still exists and still
 *     holds an admin role (lib/auth) before any session is issued.
 *   • It is self-expiring and unforgeable; rotating AUTH_SECRET invalidates
 *     every outstanding link at once.
 *   • Sign-in happens via a POST (see /admin/link) so link-preview crawlers
 *     (Telegram, scanners) that merely GET the URL can't authenticate.
 *
 * The one real tradeoff: anyone who can open the link before it expires gets in
 * as that admin. These links only ever ride owner notifications on the owner's
 * own device, and the TTL below bounds the window. Shorten ADMIN_LINK_TTL_SEC
 * to tighten it.
 */

// 7 days: long enough that a notification tapped days later still drops you
// straight in, short enough to bound a leaked link. Tune to taste.
const ADMIN_LINK_TTL_SEC = 60 * 60 * 24 * 7;

export type AdminLinkPayload = { userId: string; path: string };

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is required to sign admin-login tokens");
  return s;
}

function b64url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Buffer {
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

function sign(payloadB64: string): string {
  return b64url(createHmac("sha256", secret()).update(payloadB64).digest());
}

/** Only ever allow redirects back into the admin panel, never off-site or to
 *  an arbitrary app path. Falls back to the dashboard. */
export function sanitizeAdminPath(path: string | null | undefined): string {
  if (typeof path !== "string") return "/admin";
  // Reject protocol-relative ("//evil") and absolute URLs; require a single
  // leading slash followed by "admin".
  if (!path.startsWith("/admin") || path.startsWith("//")) return "/admin";
  return path;
}

/** Mint a deep-link token for a known admin user id + target admin path. */
export function createAdminLoginToken(
  userId: string,
  path: string,
  ttlSec: number = ADMIN_LINK_TTL_SEC,
): string {
  const payload = {
    u: userId,
    p: sanitizeAdminPath(path),
    x: Math.floor(Date.now() / 1000) + ttlSec,
  };
  const payloadB64 = b64url(Buffer.from(JSON.stringify(payload), "utf8"));
  return `${payloadB64}.${sign(payloadB64)}`;
}

/** Verify a token and return its {userId, path}, or null if invalid, tampered,
 *  or expired. Constant-time signature comparison. */
export function verifyAdminLoginToken(token: string | null | undefined): AdminLinkPayload | null {
  if (!token || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payloadB64 = token.slice(0, dot);
  const sig = token.slice(dot + 1);

  const expected = sign(payloadB64);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(fromB64url(payloadB64).toString("utf8")) as {
      u?: string;
      p?: string;
      x?: number;
    };
    if (!payload.u || !payload.x) return null;
    if (payload.x < Math.floor(Date.now() / 1000)) return null;
    return { userId: payload.u, path: sanitizeAdminPath(payload.p) };
  } catch {
    return null;
  }
}
