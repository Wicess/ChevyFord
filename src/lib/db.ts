import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { setDefaultResultOrder } from "node:dns";

// Force IPv4-first DNS for pg/Neon connections. Networks without working
// IPv6 egress (most home Wi-Fi, some serverless cold paths) otherwise
// ETIMEDOUT on every query — Neon publishes AAAA records and Node 20's
// default DNS ordering picks them first.
try {
  setDefaultResultOrder("ipv4first");
} catch {
  /* older node lacks this — harmless to skip */
}

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

let _client: PrismaClient | null = null;

function buildClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    // Defer this error to query-time. Throwing here means *any* import of `db`
    // blows up the route — including ones that hit before .env.local has
    // finished loading on cold start.
    throw new Error("DATABASE_URL is not set. Check your .env.local file.");
  }

  // Standard pg driver via @prisma/adapter-pg over the Neon pooler endpoint.
  // `uselibpqcompat=true` silences node-postgres's SSL-mode warning against
  // Neon's URL syntax. Pool capped at 10 (Neon free-tier per-IP limit); idle
  // clients close after 60s so a dev process doesn't hoard sockets.
  const pgUrl = connectionString.includes("uselibpqcompat=")
    ? connectionString
    : connectionString.replace(
        "sslmode=require",
        "uselibpqcompat=true&sslmode=require",
      );

  const adapter = new PrismaPg({
    connectionString: pgUrl,
    max: 10,
    idleTimeoutMillis: 60_000,
    // Neon free tier scales to zero after inactivity; cold-start can take
    // 5–15 seconds. Wait up to 45 so the first request after idle doesn't fail
    // with ETIMEDOUT while the endpoint is warming up.
    connectionTimeoutMillis: 45_000,
  });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn"] : ["error"],
  });
}

function getClient(): PrismaClient {
  if (_client) return _client;
  if (global.__prisma) {
    _client = global.__prisma;
    return _client;
  }
  _client = buildClient();
  if (process.env.NODE_ENV !== "production") global.__prisma = _client;
  return _client;
}

// Connection-level retry: Neon's free tier sometimes drops the first TCP
// handshake under load. Re-running an idempotent query usually works on the
// second try. We only retry on transient connection errors, not app errors.
const TRANSIENT_CODES = new Set([
  "ETIMEDOUT",
  "ECONNRESET",
  "ENOTFOUND",
  "EAI_AGAIN",
  "P1001", // Prisma "can't reach database"
  "P1008", // Prisma "operations timed out"
  "P1017", // Prisma "server closed connection"
]);

/** Exported so callers that buffer writes can tell "database asleep /
 *  unreachable, retry later" apart from a bad row. */
export function isTransient(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; cause?: { code?: string }; meta?: { code?: string } };
  return Boolean(
    (e.code && TRANSIENT_CODES.has(e.code)) ||
      (e.cause?.code && TRANSIENT_CODES.has(e.cause.code)) ||
      (e.meta?.code && TRANSIENT_CODES.has(e.meta.code)),
  );
}

function wrapModelDelegate<T extends object>(delegate: T): T {
  return new Proxy(delegate, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== "function") return value;
      return async (...args: unknown[]) => {
        const fn = value as (...a: unknown[]) => Promise<unknown>;
        const MAX = 5;
        for (let attempt = 0; attempt < MAX; attempt++) {
          try {
            return await fn.apply(target, args);
          } catch (err) {
            if (attempt === MAX - 1 || !isTransient(err)) throw err;
            // Exponential jittered backoff: ~120ms, 280ms, 600ms, 1300ms.
            const base = 120 * Math.pow(2, attempt);
            await new Promise((r) => setTimeout(r, base * (0.75 + Math.random() * 0.5)));
          }
        }
      };
    },
  });
}

// Lazy proxy: any method/property access goes through getClient(), so the
// first DB error shows up as a query failure (caught by error boundaries)
// instead of crashing the module graph at import time. Model delegates
// (.part, .order, etc.) are further wrapped to retry transient errors.
export const db = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getClient();
    const value = Reflect.get(client, prop, receiver);
    if (typeof value === "function") return value.bind(client);
    if (typeof prop === "string" && value && typeof value === "object" && !Array.isArray(value)) {
      return wrapModelDelegate(value as object);
    }
    return value;
  },
});

export type DB = typeof db;
