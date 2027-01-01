/**
 * Week-over-week visitor trend for /admin/visitors.
 *
 * Exists because a rolling 24h counter is unreadable on this store's traffic
 * shape. Friday and Saturday run ~40% below midweek, so the same healthy week
 * shows "73" on a Wednesday and "36" two days later — and a newsletter send
 * spikes one midweek day well above its own baseline. Comparing day-to-day
 * against that is guaranteed to manufacture phantom crashes and phantom wins.
 *
 * So the page leads with 7 complete days vs the 7 before them (a whole-week
 * window contains every weekday exactly once, so seasonality cancels out),
 * plus a same-weekday read for the partial day in progress.
 *
 * All counts are customer-only — see `internal-traffic.ts`.
 *
 * Query shape: every aggregate is a single GROUP BY over an indexed
 * `>= NOW() - INTERVAL` range, bucketed into local dates in JS. The obvious
 * alternative — generate_series of dates joined to correlated subqueries —
 * wraps the timestamp column in a timezone conversion per row, which throws
 * away the index and made this time out in production.
 */

import { db } from "./db";
import { ANALYTICS_TZ, INTERNAL_COUNTRIES } from "./internal-traffic";

export type TrendDay = {
  /** ISO date (YYYY-MM-DD) in ANALYTICS_TZ. */
  day: string;
  /** Three-letter weekday label, e.g. "Sat". */
  dow: string;
  /** Visitors whose very first hit landed on this day. */
  newVisitors: number;
  /** Distinct sessions that viewed a page on this day (active visitors). */
  visitors: number;
  pageviews: number;
  /** Orders placed that day (all orders, paid or not). */
  orders: number;
  /** Orders that day whose payment is confirmed. */
  paidOrders: number;
  /** True for the day currently in progress — its bars are incomplete. */
  partial: boolean;
};

export type TrendMetric = {
  label: string;
  key: "newVisitors" | "visitors" | "pageviews" | "orders";
  current: number;
  previous: number;
  /** Percent change, or null when the previous window was zero. */
  deltaPct: number | null;
};

export type VisitorTrend = {
  days: TrendDay[];
  metrics: TrendMetric[];
  /** Avg new visitors per weekday over the last 28 complete days. */
  weekdayAverages: { dow: string; avg: number }[];
  strongestDow: { dow: string; avg: number } | null;
  weakestDow: { dow: string; avg: number } | null;
  /** The partial day in progress, measured against the same weekday before it. */
  today: {
    dow: string;
    soFar: number;
    /** Same weekday, same hours elapsed, averaged over prior weeks. */
    typicalSoFar: number;
    priorWeeks: number;
  } | null;
};

// ── Local-date helpers ──────────────────────────────────────────────────────
// Prisma hands back JS Dates (UTC instants); bucketing happens against
// ANALYTICS_TZ, never the server's local zone — this runs on Vercel (UTC) and
// on the admin's machine (WAT), and both must agree with the US day boundary.

const isoFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: ANALYTICS_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const dowFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: ANALYTICS_TZ,
  weekday: "short",
});
const hourFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: ANALYTICS_TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** UTC instant → "YYYY-MM-DD" in ANALYTICS_TZ. */
function localDate(d: Date): string {
  return isoFmt.format(d);
}

/** UTC instant → "Sat" in ANALYTICS_TZ. */
function localDow(d: Date): string {
  return dowFmt.format(d);
}

/** UTC instant → hours elapsed since local midnight, as a float. */
function localHours(d: Date): number {
  const [h, m] = hourFmt.format(d).split(":").map(Number);
  return (h ?? 0) + (m ?? 0) / 60;
}

/** Step an ISO date string by n days without tripping over DST. */
function shiftIso(iso: string, n: number): string {
  const t = new Date(`${iso}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** Weekday label for an ISO date string (noon UTC dodges any zone edge). */
function isoDow(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short" }).format(
    new Date(`${iso}T12:00:00Z`),
  );
}

function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

function isInternal(country: string | null): boolean {
  return !!country && (INTERNAL_COUNTRIES as readonly string[]).includes(country.toUpperCase());
}

export async function getVisitorTrend(days = 14): Promise<VisitorTrend> {
  // Pull a couple of days past the window so timezone shift can't clip the
  // oldest bucket, then trim to the exact ET day list below.
  const lookbackDays = days + 2;
  const since = new Date(Date.now() - lookbackDays * 86_400_000);
  const since28 = new Date(Date.now() - 30 * 86_400_000);
  const since35 = new Date(Date.now() - 35 * 86_400_000);

  const [newRows, viewRows, dowRows] = await Promise.all([
    // Every visitor's first hit in the window — one indexed scan.
    db.visitor.findMany({
      where: { isBot: false, firstSeenAt: { gte: since } },
      select: { firstSeenAt: true, ipCountry: true },
    }),
    // Every pageview in the window, with its session so we can count distinct
    // actives per day. ~10k rows at current volume; revisit if that grows.
    db.pageView.findMany({
      where: { createdAt: { gte: since } },
      select: { createdAt: true, country: true, sessionId: true },
    }),
    // Weekday baseline needs a longer tail than the chart.
    db.visitor.findMany({
      where: { isBot: false, firstSeenAt: { gte: since28 } },
      select: { firstSeenAt: true, ipCountry: true },
    }),
  ]);

  // Orders in the same window, so the chart can put demand next to traffic.
  const orderRows = await db.order.findMany({
    where: { createdAt: { gte: since } },
    select: { createdAt: true, paidAt: true },
  });

  // Crawler-flagged sessions are excluded from pageview counts too — the flag
  // lives on Visitor, so resolve the session set once.
  const botSessions = new Set(
    (
      await db.visitor.findMany({
        where: { isBot: true },
        select: { sessionId: true },
      })
    ).map((v) => v.sessionId),
  );

  const todayIso = localDate(new Date());
  const dayList: string[] = [];
  for (let i = days - 1; i >= 0; i--) dayList.push(shiftIso(todayIso, -i));
  const inWindow = new Set(dayList);

  const newByDay = new Map<string, number>();
  for (const v of newRows) {
    if (isInternal(v.ipCountry)) continue;
    const d = localDate(v.firstSeenAt);
    if (inWindow.has(d)) newByDay.set(d, (newByDay.get(d) ?? 0) + 1);
  }

  const viewsByDay = new Map<string, number>();
  const sessionsByDay = new Map<string, Set<string>>();
  for (const p of viewRows) {
    if (isInternal(p.country)) continue;
    if (p.sessionId && botSessions.has(p.sessionId)) continue;
    const d = localDate(p.createdAt);
    if (!inWindow.has(d)) continue;
    viewsByDay.set(d, (viewsByDay.get(d) ?? 0) + 1);
    if (p.sessionId) {
      let set = sessionsByDay.get(d);
      if (!set) sessionsByDay.set(d, (set = new Set()));
      set.add(p.sessionId);
    }
  }

  const ordersByDay = new Map<string, number>();
  const paidByDay = new Map<string, number>();
  for (const o of orderRows) {
    const d = localDate(o.createdAt);
    if (!inWindow.has(d)) continue;
    ordersByDay.set(d, (ordersByDay.get(d) ?? 0) + 1);
    if (o.paidAt) paidByDay.set(d, (paidByDay.get(d) ?? 0) + 1);
  }

  const series: TrendDay[] = dayList.map((day) => ({
    day,
    dow: isoDow(day),
    newVisitors: newByDay.get(day) ?? 0,
    visitors: sessionsByDay.get(day)?.size ?? 0,
    pageviews: viewsByDay.get(day) ?? 0,
    orders: ordersByDay.get(day) ?? 0,
    paidOrders: paidByDay.get(day) ?? 0,
    partial: day === todayIso,
  }));

  // ── 7 complete days vs the 7 before ───────────────────────────────────────
  // The in-progress day is deliberately excluded from BOTH windows; including
  // a part-day would understate the current week by however much of it is left.
  const complete = series.filter((d) => !d.partial);
  const current = complete.slice(-7);
  const previous = complete.slice(-14, -7);
  const sum = (list: TrendDay[], key: TrendMetric["key"]) =>
    list.reduce((n, d) => n + d[key], 0);

  const metrics: TrendMetric[] = (
    [
      ["New visitors", "newVisitors"],
      ["Visitors", "visitors"],
      ["Pageviews", "pageviews"],
      ["Orders", "orders"],
    ] as const
  ).map(([label, key]) => {
    const cur = sum(current, key);
    const prev = sum(previous, key);
    return { label, key, current: cur, previous: prev, deltaPct: pctChange(cur, prev) };
  });

  // ── Weekday baselines (28 complete days) ──────────────────────────────────
  const dowTotals = new Map<string, { n: number; days: Set<string> }>();
  for (const v of dowRows) {
    if (isInternal(v.ipCountry)) continue;
    const d = localDate(v.firstSeenAt);
    if (d === todayIso) continue; // partial day would drag its weekday down
    const dow = localDow(v.firstSeenAt);
    let e = dowTotals.get(dow);
    if (!e) dowTotals.set(dow, (e = { n: 0, days: new Set() }));
    e.n++;
    e.days.add(d);
  }
  const ORDER = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const weekdayAverages = ORDER.filter((d) => dowTotals.has(d)).map((dow) => {
    const e = dowTotals.get(dow)!;
    return { dow, avg: Math.round((e.n / Math.max(e.days.size, 1)) * 10) / 10 };
  });
  const ranked = [...weekdayAverages].sort((a, b) => b.avg - a.avg);
  const strongestDow = ranked[0] ?? null;
  const weakestDow = ranked.length > 1 ? ranked[ranked.length - 1]! : null;

  // ── Today so far vs the same weekday, same hours elapsed ──────────────────
  // The honest read on a partial day: 4 new visitors by 2am says nothing next
  // to a full Wednesday, but plenty next to the last four Saturdays at 2am.
  const now = new Date();
  const cutoffHours = localHours(now);
  const todayDow = localDow(now);
  const sameSlice = new Map<string, number>();
  const historical = await db.visitor.findMany({
    where: { isBot: false, firstSeenAt: { gte: since35 } },
    select: { firstSeenAt: true, ipCountry: true },
  });
  for (const v of historical) {
    if (isInternal(v.ipCountry)) continue;
    if (localDow(v.firstSeenAt) !== todayDow) continue;
    if (localHours(v.firstSeenAt) > cutoffHours) continue;
    const d = localDate(v.firstSeenAt);
    sameSlice.set(d, (sameSlice.get(d) ?? 0) + 1);
  }
  const priorDays = [...sameSlice.entries()].filter(([d]) => d !== todayIso);
  const today: VisitorTrend["today"] = {
    dow: todayDow,
    soFar: sameSlice.get(todayIso) ?? 0,
    typicalSoFar: priorDays.length
      ? Math.round((priorDays.reduce((n, [, v]) => n + v, 0) / priorDays.length) * 10) / 10
      : 0,
    priorWeeks: priorDays.length,
  };

  return { days: series, metrics, weekdayAverages, strongestDow, weakestDow, today };
}
