import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Passwordless customer sign-in tokens. A short-lived, server-signed token lets
 * a guest who just checked out (or who asks for a sign-in link by email) land in
 * their account without a password — the account is keyed purely by verified
 * email, so there is no customer password to store or leak.
 *
 * The token is an HMAC-SHA256 over `{email, expiry}` using AUTH_SECRET, so it is
 * unforgeable and self-expiring. Rotating AUTH_SECRET invalidates every
 * outstanding link. No DB row is needed.
 */

const DEFAULT_TTL_SEC = 60 * 60 * 24 * 14; // 14 days — covers the confirmation email's lifetime

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is required to sign order-login tokens");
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

/** Create a sign-in token for a verified email. */
export function createOrderLoginToken(email: string, ttlSec: number = DEFAULT_TTL_SEC): string {
  const normalized = email.trim().toLowerCase();
  const payload = { e: normalized, x: Math.floor(Date.now() / 1000) + ttlSec };
  const payloadB64 = b64url(Buffer.from(JSON.stringify(payload), "utf8"));
  return `${payloadB64}.${sign(payloadB64)}`;
}

/** Verify a token and return the email it authorises, or null if it is invalid,
 *  tampered, or expired. Constant-time signature comparison. */
export function verifyOrderLoginToken(token: string | null | undefined): string | null {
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
    const payload = JSON.parse(fromB64url(payloadB64).toString("utf8")) as { e?: string; x?: number };
    if (!payload.e || !payload.x) return null;
    if (payload.x < Math.floor(Date.now() / 1000)) return null;
    return payload.e;
  } catch {
    return null;
  }
}

/**
 * Review tokens — let a buyer rate ONE paid order from the in-chat rating card
 * (or the /review/[token] page) without signing in. Same HMAC as the sign-in
 * token, but the signature covers a "review." prefix, so a review token can
 * never be replayed as a sign-in token (or the other way round).
 */
const REVIEW_TTL_SEC = 60 * 60 * 24 * 45; // 45 days — long enough for the part to arrive and be fitted

export function signReviewToken(orderNumber: string, email: string): string {
  const payload = { n: orderNumber, e: email.trim().toLowerCase(), x: Math.floor(Date.now() / 1000) + REVIEW_TTL_SEC };
  const payloadB64 = b64url(Buffer.from(JSON.stringify(payload), "utf8"));
  return `${payloadB64}.${sign(`review.${payloadB64}`)}`;
}

export function verifyReviewToken(token: string | null | undefined): { number: string; email: string } | null {
  if (!token || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payloadB64 = token.slice(0, dot);
  const a = Buffer.from(token.slice(dot + 1));
  const b = Buffer.from(sign(`review.${payloadB64}`));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(fromB64url(payloadB64).toString("utf8")) as { n?: unknown; e?: unknown; x?: unknown };
    if (typeof p.n !== "string" || typeof p.e !== "string" || typeof p.x !== "number") return null;
    if (p.x < Math.floor(Date.now() / 1000)) return null;
    return { number: p.n, email: p.e };
  } catch {
    return null;
  }
}
