import "server-only";
import { env } from "@/lib/env";
import { headers } from "next/headers";

/**
 * Sliding-window rate limiter backed by Upstash Redis. Like every third-party
 * service in this app it degrades gracefully: with no Upstash env configured it
 * returns `{ success: true }` so the app runs on DATABASE_URL + AUTH_SECRET
 * alone (see lib/db.ts for the same principle). The limiter is only a brute-force
 * speed bump, never a correctness gate — the real auth check always follows.
 */
type RateLimitArgs = {
  name: string;
  identifier: string;
  requests: number;
  /** e.g. "15 m", "1 h", "30 s" */
  window: string;
};

type RateLimitResult = { success: boolean; remaining: number };

function windowToSeconds(window: string): number {
  const m = window.trim().match(/^(\d+)\s*([smhd])$/i);
  if (!m) return 900;
  const n = Number(m[1]);
  const unit = m[2].toLowerCase();
  return n * (unit === "s" ? 1 : unit === "m" ? 60 : unit === "h" ? 3600 : 86400);
}

export async function enforceRateLimit(args: RateLimitArgs): Promise<RateLimitResult> {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return { success: true, remaining: args.requests };

  const key = `rl:${args.name}:${args.identifier}`;
  const ttl = windowToSeconds(args.window);

  try {
    // Atomic INCR; set the TTL only on the first hit of the window.
    const incrRes = await fetch(`${url}/incr/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const { result: count } = (await incrRes.json()) as { result: number };
    if (count === 1) {
      await fetch(`${url}/expire/${encodeURIComponent(key)}/${ttl}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
    }
    const remaining = Math.max(0, args.requests - count);
    return { success: count <= args.requests, remaining };
  } catch {
    // Redis unreachable → fail open; the auth check still gates access.
    return { success: true, remaining: args.requests };
  }
}

/** Best-effort client IP from the edge/proxy headers. */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return h.get("x-real-ip") ?? "unknown";
}
