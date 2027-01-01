/**
 * Analytics dashboard aggregations.
 *
 * One module, several pure query functions that take a Period and return
 * shaped data ready for charts/tables. Server-only.
 *
 * Internal-account exclusion is opt-in via the `?exclude=internal` URL flag
 * on the analytics page. When set, the toggle fans out across BOTH branches:
 *   - Order-shaped aggregations filter by `email NOT IN EXCLUDED_EMAILS`.
 *   - Visitor-shaped aggregations (page views, product views, distinct
 *     visitors, channel mix, geo breakdown) filter by `sessionId NOT IN
 *     [admin session IDs]`, which we look up once per request from the
 *     Visitor table (stitched session → email mapping).
 * That way the admin sees a clean, real-customer dashboard with one click,
 * without the page-view tracker having to know who's admin client-side.
 */

import { cache } from "react";
import { db } from "./db";
import { EXCLUDED_EMAILS, internalTrafficFilter } from "./internal-traffic";

/**
 * Internal accounts whose orders & cart events should never appear in
 * customer-facing analytics. Add new admins/testers here as they're
 * onboarded. Lower-case for case-insensitive comparison.
 */
export { EXCLUDED_EMAILS };

/**
 * Standard Prisma `where` fragment for order ANALYTICS queries. Two jobs:
 *
 *  1. Always exclude orders the admin "deleted" (soft-cancelled → hiddenFromStats),
 *     so a removed order never counts toward orders, revenue or any channel
 *     breakdown — matching the rest of the app.
 *  2. Optionally exclude internal-account orders when the admin opts in via
 *     `?exclude=internal` on the analytics page.
 *
 *   ...internalOrderFilter(excludeInternal)
 *
 * Spread into every order aggregate/count/groupBy here, so both rules apply in
 * one place rather than being re-added per query.
 */
export function internalOrderFilter(excludeInternal: boolean) {
  const base = { hiddenFromStats: false as const };
  return excludeInternal ? { ...base, email: { notIn: EXCLUDED_EMAILS } } : base;
}

/**
 * Look up the session IDs that belong to internal accounts so we can hide
 * their page views, product views, geo entries, channel mix, etc. when the
 * admin toggles `?exclude=internal`.
 *
 * Two ways in: a known admin email on the stitched Visitor row, or a country
 * in INTERNAL_COUNTRIES. The email rule alone missed most team traffic —
 * the team browses the storefront signed out, so those sessions carry no
 * email at all and sailed straight into the customer numbers. Geo is what
 * actually catches them; see `internal-traffic.ts`.
 *
 * Wrapped in React's `cache()` so the entire analytics page only runs this
 * lookup once per request even though every aggregation calls it.
 */
const fetchInternalSessionIds = cache(async (): Promise<string[]> => {
  const rows = await db.visitor.findMany({
    where: {
      OR: [{ email: { in: EXCLUDED_EMAILS } }, internalTrafficFilter()],
    },
    select: { sessionId: true },
  });
  return rows.map((r) => r.sessionId).filter(Boolean);
});

/**
 * Sessions flagged as crawlers (Visitor.isBot). The flag lives on the
 * Visitor row, so page/product-view counts have to resolve it to session ids.
 * Cached per request, like the internal lookup above.
 */
const fetchBotSessionIds = cache(async (): Promise<string[]> => {
  const rows = await db.visitor.findMany({
    where: { isBot: true },
    select: { sessionId: true },
  });
  return rows.map((r) => r.sessionId).filter(Boolean);
});

/**
 * Prisma `where` fragment for PageView/ProductView/CartEvent queries.
 *
 * Crawler-flagged sessions are ALWAYS dropped: a visit count that includes a
 * sitemap crawler isn't a count of visits, and the visitors page already hides
 * them — the two must agree. Internal-account sessions are dropped only when
 * `excludeInternal` is on. Falls back to `{}` when there is nothing to
 * exclude so we never filter all rows with a malformed `notIn: []`.
 */
export async function internalSessionFilter(
  excludeInternal: boolean,
): Promise<Record<string, unknown>> {
  const [bots, internal] = await Promise.all([
    fetchBotSessionIds(),
    excludeInternal ? fetchInternalSessionIds() : Promise.resolve([] as string[]),
  ]);
  const ids = [...new Set([...bots, ...internal])];
  if (ids.length === 0) return {};
  return { sessionId: { notIn: ids } };
}

// ────────────────────────────────────────────────────────────────────────────
// Part views
// ────────────────────────────────────────────────────────────────────────────
// WHAM logs a separate ProductView row per product page. Here a part page is
// already a PageView at /parts/<slug>, so part views are derived from those
// rather than paying for a second write on every visit. /parts/<seg> also
// serves category pages, so a hit only counts when <seg> is a real part slug.

const partSlugMap = cache(async (): Promise<Map<string, string>> => {
  const parts = await db.part.findMany({ select: { id: true, slug: true } });
  return new Map(parts.map((p) => [p.slug, p.id]));
});

function partSlugOf(path: string): string | null {
  const m = /^\/parts\/([^/?#]+)\/?(?:[?#].*)?$/.exec(path);
  return m ? decodeURIComponent(m[1]!) : null;
}

type PartViewRow = { createdAt: Date; sessionId: string | null; partId: string; refererDomain: string | null };

async function partViews(where: Record<string, unknown>): Promise<PartViewRow[]> {
  const [slugs, rows] = await Promise.all([
    partSlugMap(),
    db.pageView.findMany({
      where: { ...where, path: { startsWith: "/parts/" } },
      select: { createdAt: true, sessionId: true, path: true, refererDomain: true },
    }),
  ]);
  const out: PartViewRow[] = [];
  for (const r of rows) {
    const slug = partSlugOf(r.path);
    const partId = slug ? slugs.get(slug) : undefined;
    if (partId) out.push({ createdAt: r.createdAt, sessionId: r.sessionId, partId, refererDomain: r.refererDomain });
  }
  return out;
}

async function countPartViews(where: Record<string, unknown>): Promise<number> {
  return (await partViews(where)).length;
}

export type Period = "24h" | "7d" | "30d" | "90d";

export const PERIODS: { key: Period; label: string }[] = [
  { key: "24h", label: "Last 24h" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
];

export type PeriodBounds = {
  current: { start: Date; end: Date };
  previous: { start: Date; end: Date };
  bucketUnit: "hour" | "day";
  bucketCount: number;
};

export function getPeriodBounds(period: Period, now = new Date()): PeriodBounds {
  const end = new Date(now);
  let start: Date;
  let bucketUnit: "hour" | "day";
  let bucketCount: number;

  switch (period) {
    case "24h":
      start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
      bucketUnit = "hour";
      bucketCount = 24;
      break;
    case "7d":
      start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
      bucketUnit = "day";
      bucketCount = 7;
      break;
    case "30d":
      start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
      bucketUnit = "day";
      bucketCount = 30;
      break;
    case "90d":
      start = new Date(end.getTime() - 90 * 24 * 60 * 60 * 1000);
      bucketUnit = "day";
      bucketCount = 90;
      break;
  }

  const previousStart = new Date(start.getTime() - (end.getTime() - start.getTime()));
  return {
    current: { start, end },
    previous: { start: previousStart, end: start },
    bucketUnit,
    bucketCount,
  };
}

function bucketKey(date: Date, unit: "hour" | "day"): string {
  const d = new Date(date);
  if (unit === "hour") {
    d.setMinutes(0, 0, 0);
  } else {
    d.setHours(0, 0, 0, 0);
  }
  return d.toISOString();
}

function emptyBuckets(bounds: PeriodBounds): Map<string, { ts: Date }> {
  const map = new Map<string, { ts: Date }>();
  const stepMs = bounds.bucketUnit === "hour" ? 3600_000 : 86400_000;
  // Align start to bucket boundary (floor)
  const aligned = new Date(bounds.current.start);
  if (bounds.bucketUnit === "hour") aligned.setMinutes(0, 0, 0);
  else aligned.setHours(0, 0, 0, 0);

  for (let i = 0; i < bounds.bucketCount; i++) {
    const ts = new Date(aligned.getTime() + i * stepMs);
    map.set(ts.toISOString(), { ts });
  }
  return map;
}

// ────────────────────────────────────────────────────────────────────────────
// KPIs
// ────────────────────────────────────────────────────────────────────────────

export type KpiPayload = {
  visitors: number;
  pageViews: number;
  orders: number;
  revenueCents: number;
  prevVisitors: number;
  prevPageViews: number;
  prevOrders: number;
  prevRevenueCents: number;
};

export async function getKpis(period: Period, excludeInternal = false): Promise<KpiPayload> {
  const b = getPeriodBounds(period);
  const sessionFilter = await internalSessionFilter(excludeInternal);

  const [
    currentVisitors,
    currentPageViewCount,
    currentOrderAgg,
    prevVisitors,
    prevPageViewCount,
    prevOrderAgg,
  ] = await Promise.all([
    distinctVisitors(b.current.start, b.current.end, sessionFilter),
    db.pageView.count({
      where: { createdAt: { gte: b.current.start, lt: b.current.end }, ...sessionFilter },
    }),
    db.order.aggregate({
      where: {
        createdAt: { gte: b.current.start, lt: b.current.end },
        paidAt: { not: null },
        ...internalOrderFilter(excludeInternal),
      },
      _count: { _all: true },
      _sum: { totalCents: true },
    }),
    distinctVisitors(b.previous.start, b.previous.end, sessionFilter),
    db.pageView.count({
      where: { createdAt: { gte: b.previous.start, lt: b.previous.end }, ...sessionFilter },
    }),
    db.order.aggregate({
      where: {
        createdAt: { gte: b.previous.start, lt: b.previous.end },
        paidAt: { not: null },
        ...internalOrderFilter(excludeInternal),
      },
      _count: { _all: true },
      _sum: { totalCents: true },
    }),
  ]);

  return {
    visitors: currentVisitors,
    pageViews: currentPageViewCount,
    orders: currentOrderAgg._count._all,
    revenueCents: currentOrderAgg._sum.totalCents ?? 0,
    prevVisitors,
    prevPageViews: prevPageViewCount,
    prevOrders: prevOrderAgg._count._all,
    prevRevenueCents: prevOrderAgg._sum.totalCents ?? 0,
  };
}

async function distinctVisitors(
  start: Date,
  end: Date,
  sessionFilter: Record<string, unknown> = {},
): Promise<number> {
  const rows = await db.pageView.findMany({
    where: { createdAt: { gte: start, lt: end }, sessionId: { not: null }, ...sessionFilter },
    select: { sessionId: true },
    distinct: ["sessionId"],
  });
  return rows.length;
}

// ────────────────────────────────────────────────────────────────────────────
// Traffic trend
// ────────────────────────────────────────────────────────────────────────────

export type TrafficPoint = {
  ts: string;
  label: string;
  visitors: number;
  pageViews: number;
  orders: number;
};

export async function getTrafficTrend(period: Period, excludeInternal = false): Promise<TrafficPoint[]> {
  const b = getPeriodBounds(period);
  const sessionFilter = await internalSessionFilter(excludeInternal);

  const [pageViews, orders] = await Promise.all([
    db.pageView.findMany({
      where: { createdAt: { gte: b.current.start, lt: b.current.end }, ...sessionFilter },
      select: { createdAt: true, sessionId: true },
    }),
    db.order.findMany({
      where: {
        createdAt: { gte: b.current.start, lt: b.current.end },
        paidAt: { not: null },
        ...internalOrderFilter(excludeInternal),
      },
      select: { createdAt: true },
    }),
  ]);

  const buckets = emptyBuckets(b);
  type Acc = { pageViews: number; orders: number; sessions: Set<string> };
  const acc = new Map<string, Acc>();
  for (const [k, { ts }] of buckets) {
    acc.set(k, { pageViews: 0, orders: 0, sessions: new Set() });
    void ts;
  }

  for (const pv of pageViews) {
    const key = bucketKey(pv.createdAt, b.bucketUnit);
    const slot = acc.get(key);
    if (!slot) continue;
    slot.pageViews++;
    if (pv.sessionId) slot.sessions.add(pv.sessionId);
  }
  for (const o of orders) {
    const key = bucketKey(o.createdAt, b.bucketUnit);
    const slot = acc.get(key);
    if (slot) slot.orders++;
  }

  return Array.from(buckets.entries()).map(([k, { ts }]) => {
    const slot = acc.get(k)!;
    return {
      ts: ts.toISOString(),
      label: formatBucketLabel(ts, b.bucketUnit),
      visitors: slot.sessions.size,
      pageViews: slot.pageViews,
      orders: slot.orders,
    };
  });
}

function formatBucketLabel(ts: Date, unit: "hour" | "day"): string {
  if (unit === "hour") {
    return ts.toLocaleTimeString(undefined, { hour: "2-digit", hour12: false });
  }
  return ts.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// ────────────────────────────────────────────────────────────────────────────
// Channel breakdown (from paid orders)
// ────────────────────────────────────────────────────────────────────────────

export type ChannelRow = { channel: string; orders: number; revenueCents: number };

export async function getChannelBreakdown(period: Period, excludeInternal = false): Promise<ChannelRow[]> {
  const b = getPeriodBounds(period);
  const rows = await db.order.groupBy({
    by: ["channel"],
    where: {
      createdAt: { gte: b.current.start, lt: b.current.end },
      paidAt: { not: null },
      ...internalOrderFilter(excludeInternal),
    },
    _count: { _all: true },
    _sum: { totalCents: true },
  });
  return rows
    .map((r) => ({
      channel: r.channel ?? "unknown",
      orders: r._count._all,
      revenueCents: r._sum.totalCents ?? 0,
    }))
    .sort((a, b) => b.revenueCents - a.revenueCents);
}

// ────────────────────────────────────────────────────────────────────────────
// Simple groupBy helpers
// ────────────────────────────────────────────────────────────────────────────

type LabeledRow = { label: string; count: number };

async function groupCount(
  field: "device" | "browser" | "os" | "country" | "city" | "refererDomain",
  start: Date,
  end: Date,
  sessionFilter: Record<string, unknown> = {},
  limit = 8,
): Promise<LabeledRow[]> {
  const rows = await db.pageView.groupBy({
    by: [field],
    where: { createdAt: { gte: start, lt: end }, ...sessionFilter },
    _count: { _all: true },
  });
  return rows
    .map((r) => ({
      label: (r as Record<string, unknown>)[field] as string | null,
      count: r._count._all,
    }))
    .map((r) => ({ label: r.label ?? "Unknown", count: r.count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export async function getDeviceBreakdown(period: Period, excludeInternal = false): Promise<LabeledRow[]> {
  const b = getPeriodBounds(period);
  const sessionFilter = await internalSessionFilter(excludeInternal);
  return groupCount("device", b.current.start, b.current.end, sessionFilter);
}

export async function getBrowserBreakdown(period: Period, excludeInternal = false): Promise<LabeledRow[]> {
  const b = getPeriodBounds(period);
  const sessionFilter = await internalSessionFilter(excludeInternal);
  return groupCount("browser", b.current.start, b.current.end, sessionFilter);
}

export async function getReferrerBreakdown(period: Period, excludeInternal = false): Promise<LabeledRow[]> {
  const b = getPeriodBounds(period);
  const sessionFilter = await internalSessionFilter(excludeInternal);
  return groupCount("refererDomain", b.current.start, b.current.end, sessionFilter, 10);
}

// ────────────────────────────────────────────────────────────────────────────
// Geo (country + city)
// ────────────────────────────────────────────────────────────────────────────

export type GeoRow = { country: string; city: string; visitors: number };

export async function getGeoBreakdown(period: Period, excludeInternal = false): Promise<GeoRow[]> {
  const b = getPeriodBounds(period);
  const sessionFilter = await internalSessionFilter(excludeInternal);
  const rows = await db.pageView.groupBy({
    by: ["country", "city"],
    where: {
      createdAt: { gte: b.current.start, lt: b.current.end },
      country: { not: null },
      ...sessionFilter,
    },
    _count: { _all: true },
  });
  return rows
    .map((r) => ({
      country: r.country ?? "—",
      city: r.city ?? "—",
      visitors: r._count._all,
    }))
    .sort((a, b) => b.visitors - a.visitors)
    .slice(0, 20);
}

// ────────────────────────────────────────────────────────────────────────────
// Top products (from PAID order line items in the period)
// ────────────────────────────────────────────────────────────────────────────

export type TopProductRow = {
  productId: string;
  title: string;
  units: number;
  revenueCents: number;
};

export async function getTopProducts(period: Period, excludeInternal = false): Promise<TopProductRow[]> {
  const b = getPeriodBounds(period);
  const lines = await db.orderItem.findMany({
    where: {
      partId: { not: null },
      order: {
        createdAt: { gte: b.current.start, lt: b.current.end },
        paidAt: { not: null },
        ...internalOrderFilter(excludeInternal),
      },
    },
    select: { partId: true, name: true, quantity: true, priceCents: true },
  });
  const agg = new Map<string, TopProductRow>();
  for (const l of lines) {
    const id = l.partId!;
    const row = agg.get(id) ?? { productId: id, title: l.name, units: 0, revenueCents: 0 };
    row.units += l.quantity;
    row.revenueCents += l.priceCents * l.quantity;
    agg.set(id, row);
  }
  const top = [...agg.values()].sort((x, y) => y.revenueCents - x.revenueCents).slice(0, 10);
  if (top.length === 0) return [];
  const parts = await db.part.findMany({ where: { id: { in: top.map((r) => r.productId) } }, select: { id: true, name: true } });
  const names = new Map(parts.map((p) => [p.id, p.name]));
  return top.map((r) => ({ ...r, title: names.get(r.productId) ?? r.title }));
}

// ────────────────────────────────────────────────────────────────────────────
// Campaign performance summary (last 90d max)
// ────────────────────────────────────────────────────────────────────────────

export type CampaignRow = {
  id: string;
  slug: string;
  name: string;
  clicks: number;
  orders: number;
  revenueCents: number;
};

export async function getCampaignPerformance(period: Period, excludeInternal = false): Promise<CampaignRow[]> {
  const b = getPeriodBounds(period);
  const sessionFilter = await internalSessionFilter(excludeInternal);

  const [clickRows, orderRows] = await Promise.all([
    db.campaignClick.groupBy({
      by: ["campaignId"],
      where: { createdAt: { gte: b.current.start, lt: b.current.end }, ...sessionFilter },
      _count: { _all: true },
    }),
    db.order.groupBy({
      by: ["campaignId"],
      where: {
        createdAt: { gte: b.current.start, lt: b.current.end },
        campaignId: { not: null },
        paidAt: { not: null },
        ...internalOrderFilter(excludeInternal),
      },
      _count: { _all: true },
      _sum: { totalCents: true },
    }),
  ]);

  const ids = new Set<string>();
  clickRows.forEach((r) => ids.add(r.campaignId));
  orderRows.forEach((r) => r.campaignId && ids.add(r.campaignId));
  if (ids.size === 0) return [];

  const campaigns = await db.campaign.findMany({
    where: { id: { in: Array.from(ids) } },
    select: { id: true, slug: true, name: true },
  });
  const meta = new Map(campaigns.map((c) => [c.id, c]));
  const clickByCampaign = new Map(clickRows.map((r) => [r.campaignId, r._count._all]));
  const orderByCampaign = new Map(
    orderRows
      .filter((r) => r.campaignId)
      .map((r) => [r.campaignId as string, { orders: r._count._all, revenue: r._sum.totalCents ?? 0 }]),
  );

  return Array.from(ids)
    .map((id) => {
      const m = meta.get(id);
      const orderStats = orderByCampaign.get(id);
      return {
        id,
        slug: m?.slug ?? id,
        name: m?.name ?? "(deleted)",
        clicks: clickByCampaign.get(id) ?? 0,
        orders: orderStats?.orders ?? 0,
        revenueCents: orderStats?.revenue ?? 0,
      };
    })
    .sort((a, b) => b.revenueCents - a.revenueCents || b.clicks - a.clicks)
    .slice(0, 8);
}

// ────────────────────────────────────────────────────────────────────────────
// Live / today / yesterday / all-time
// ────────────────────────────────────────────────────────────────────────────

export async function getActiveVisitors(
  windowMs = 5 * 60 * 1000,
  excludeInternal = false,
): Promise<number> {
  const since = new Date(Date.now() - windowMs);
  const sessionFilter = await internalSessionFilter(excludeInternal);
  const rows = await db.pageView.findMany({
    where: { createdAt: { gte: since }, sessionId: { not: null }, ...sessionFilter },
    select: { sessionId: true },
    distinct: ["sessionId"],
  });
  return rows.length;
}

export async function getQuickStats(excludeInternal = false): Promise<{
  today: number;
  yesterday: number;
  allTime: number;
}> {
  const now = new Date();
  const startToday = new Date(now);
  startToday.setHours(0, 0, 0, 0);
  const startYesterday = new Date(startToday.getTime() - 24 * 60 * 60 * 1000);
  const sessionFilter = await internalSessionFilter(excludeInternal);

  const [today, yesterday, allTime] = await Promise.all([
    db.pageView.count({ where: { createdAt: { gte: startToday }, ...sessionFilter } }),
    db.pageView.count({
      where: { createdAt: { gte: startYesterday, lt: startToday }, ...sessionFilter },
    }),
    db.pageView.count({ where: sessionFilter }),
  ]);
  return { today, yesterday, allTime };
}

// ────────────────────────────────────────────────────────────────────────────
// Extended KPIs (5 metrics) with deltas + today figures
// ────────────────────────────────────────────────────────────────────────────

export type ExtendedKpiPayload = {
  pageViews: number;
  pageViewsPrev: number;
  pageViewsToday: number;
  uniqueVisitors: number;
  uniqueVisitorsPrev: number;
  uniqueVisitorsToday: number;
  productViews: number;
  productViewsPrev: number;
  productViewsToday: number;
  orders: number;
  ordersPrev: number;
  ordersToday: number;
  uniqueCustomers: number;
  conversion: number;
  conversionPrev: number;
};

export async function getExtendedKpis(period: Period, excludeInternal = false): Promise<ExtendedKpiPayload> {
  const b = getPeriodBounds(period);
  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const sessionFilter = await internalSessionFilter(excludeInternal);

  const [
    pvCur,
    pvPrev,
    pvToday,
    sessCur,
    sessPrev,
    sessToday,
    productCur,
    productPrev,
    productToday,
    ordersCur,
    ordersPrev,
    ordersToday,
  ] = await Promise.all([
    db.pageView.count({ where: { createdAt: { gte: b.current.start, lt: b.current.end }, ...sessionFilter } }),
    db.pageView.count({ where: { createdAt: { gte: b.previous.start, lt: b.previous.end }, ...sessionFilter } }),
    db.pageView.count({ where: { createdAt: { gte: startToday }, ...sessionFilter } }),
    db.pageView.findMany({
      where: { createdAt: { gte: b.current.start, lt: b.current.end }, sessionId: { not: null }, ...sessionFilter },
      select: { sessionId: true },
      distinct: ["sessionId"],
    }),
    db.pageView.findMany({
      where: { createdAt: { gte: b.previous.start, lt: b.previous.end }, sessionId: { not: null }, ...sessionFilter },
      select: { sessionId: true },
      distinct: ["sessionId"],
    }),
    db.pageView.findMany({
      where: { createdAt: { gte: startToday }, sessionId: { not: null }, ...sessionFilter },
      select: { sessionId: true },
      distinct: ["sessionId"],
    }),
    countPartViews({ createdAt: { gte: b.current.start, lt: b.current.end }, ...sessionFilter }),
    countPartViews({ createdAt: { gte: b.previous.start, lt: b.previous.end }, ...sessionFilter }),
    countPartViews({ createdAt: { gte: startToday }, ...sessionFilter }),
    db.order.count({
      where: {
        createdAt: { gte: b.current.start, lt: b.current.end },
        ...internalOrderFilter(excludeInternal),
      },
    }),
    db.order.count({
      where: {
        createdAt: { gte: b.previous.start, lt: b.previous.end },
        ...internalOrderFilter(excludeInternal),
      },
    }),
    db.order.count({
      where: { createdAt: { gte: startToday }, ...internalOrderFilter(excludeInternal) },
    }),
  ]);

  const uniqueVisitors = sessCur.length;
  const uniqueVisitorsPrev = sessPrev.length;
  const uniqueVisitorsToday = sessToday.length;

  const conversion = uniqueVisitors > 0 ? (ordersCur / uniqueVisitors) * 100 : 0;
  const conversionPrev = uniqueVisitorsPrev > 0 ? (ordersPrev / uniqueVisitorsPrev) * 100 : 0;

  // Unique customers = distinct emails on orders in the current window
  const orderEmails = await db.order.findMany({
    where: {
      createdAt: { gte: b.current.start, lt: b.current.end },
      ...internalOrderFilter(excludeInternal),
    },
    select: { email: true },
    distinct: ["email"],
  });

  return {
    pageViews: pvCur,
    pageViewsPrev: pvPrev,
    pageViewsToday: pvToday,
    uniqueVisitors,
    uniqueVisitorsPrev,
    uniqueVisitorsToday,
    productViews: productCur,
    productViewsPrev: productPrev,
    productViewsToday: productToday,
    orders: ordersCur,
    ordersPrev,
    ordersToday,
    uniqueCustomers: orderEmails.length,
    conversion,
    conversionPrev,
  };
}

// ────────────────────────────────────────────────────────────────────────────
// Two-series traffic trend (page views + product views)
// ────────────────────────────────────────────────────────────────────────────

export type TwoSeriesPoint = {
  ts: string;
  label: string;
  pageViews: number;
  productViews: number;
};

export async function getTrafficSeries(period: Period, excludeInternal = false): Promise<TwoSeriesPoint[]> {
  const b = getPeriodBounds(period);
  const sessionFilter = await internalSessionFilter(excludeInternal);

  const [pvs, prods] = await Promise.all([
    db.pageView.findMany({
      where: { createdAt: { gte: b.current.start, lt: b.current.end }, ...sessionFilter },
      select: { createdAt: true },
    }),
    partViews({ createdAt: { gte: b.current.start, lt: b.current.end }, ...sessionFilter }),
  ]);

  const stepMs = b.bucketUnit === "hour" ? 3600_000 : 86400_000;
  const aligned = new Date(b.current.start);
  if (b.bucketUnit === "hour") aligned.setMinutes(0, 0, 0);
  else aligned.setHours(0, 0, 0, 0);

  const buckets = new Map<string, { ts: Date; pageViews: number; productViews: number }>();
  for (let i = 0; i < b.bucketCount; i++) {
    const ts = new Date(aligned.getTime() + i * stepMs);
    buckets.set(ts.toISOString(), { ts, pageViews: 0, productViews: 0 });
  }

  const keyFor = (d: Date) => {
    const x = new Date(d);
    if (b.bucketUnit === "hour") x.setMinutes(0, 0, 0);
    else x.setHours(0, 0, 0, 0);
    return x.toISOString();
  };

  for (const v of pvs) {
    const slot = buckets.get(keyFor(v.createdAt));
    if (slot) slot.pageViews++;
  }
  for (const v of prods) {
    const slot = buckets.get(keyFor(v.createdAt));
    if (slot) slot.productViews++;
  }

  return Array.from(buckets.values()).map((s) => ({
    ts: s.ts.toISOString(),
    label:
      b.bucketUnit === "hour"
        ? s.ts.toLocaleTimeString(undefined, { hour: "2-digit", hour12: false })
        : s.ts.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    pageViews: s.pageViews,
    productViews: s.productViews,
  }));
}

// ────────────────────────────────────────────────────────────────────────────
// OS breakdown
// ────────────────────────────────────────────────────────────────────────────

export async function getOsBreakdown(period: Period, excludeInternal = false): Promise<{ label: string; count: number }[]> {
  const b = getPeriodBounds(period);
  const sessionFilter = await internalSessionFilter(excludeInternal);
  const rows = await db.pageView.groupBy({
    by: ["os"],
    where: { createdAt: { gte: b.current.start, lt: b.current.end }, ...sessionFilter },
    _count: { _all: true },
  });
  return rows
    .map((r) => ({ label: r.os ?? "Unknown", count: r._count._all }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

// ────────────────────────────────────────────────────────────────────────────
// Orders deep-dive aggregations
// ────────────────────────────────────────────────────────────────────────────

export type CountryRow = { country: string; count: number };
export type CityRow = { city: string; country: string; count: number };

export async function getOrdersByCountry(period: Period, excludeInternal = false): Promise<CountryRow[]> {
  const b = getPeriodBounds(period);
  // Prefer IP-derived country (populated for every order via Vercel edge
  // headers, including Fast Orders with no shipping address). Fall back
  // to shipping address country for older orders that pre-date the IP
  // capture.
  const orders = await db.order.findMany({
    where: {
      createdAt: { gte: b.current.start, lt: b.current.end },
      ...internalOrderFilter(excludeInternal),
    },
    select: {
      ipCountry: true,
      shipCountry: true,
    },
  });
  const counts = new Map<string, number>();
  for (const o of orders) {
    const c = o.ipCountry ?? o.shipCountry ?? "Unknown";
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([country, count]) => ({ country, count }))
    .sort((a, b) => b.count - a.count);
}

export async function getOrdersByCity(period: Period, excludeInternal = false): Promise<CityRow[]> {
  const b = getPeriodBounds(period);
  // Same priority: IP-derived city wins, shipping address city is the
  // fallback. This way Fast Orders (no address) still report a city.
  const orders = await db.order.findMany({
    where: {
      createdAt: { gte: b.current.start, lt: b.current.end },
      ...internalOrderFilter(excludeInternal),
    },
    select: {
      ipCity: true,
      ipCountry: true,
      shipCity: true,
      shipCountry: true,
    },
  });
  const counts = new Map<string, { city: string; country: string; count: number }>();
  for (const o of orders) {
    const city = o.ipCity ?? o.shipCity;
    const country = o.ipCountry ?? o.shipCountry ?? "—";
    if (!city) continue;
    const key = `${city}|${country}`;
    const prev = counts.get(key);
    if (prev) prev.count++;
    else counts.set(key, { city, country, count: 1 });
  }
  return Array.from(counts.values()).sort((a, b) => b.count - a.count);
}

export type MostOrderedProductRow = {
  productId: string;
  title: string;
  imageUrl: string | null;
  units: number;
  orders: number;
};

export async function getMostOrderedProducts(period: Period, excludeInternal = false): Promise<MostOrderedProductRow[]> {
  const b = getPeriodBounds(period);
  const lines = await db.orderItem.findMany({
    where: {
      partId: { not: null },
      order: {
        createdAt: { gte: b.current.start, lt: b.current.end },
        ...internalOrderFilter(excludeInternal),
      },
    },
    select: { partId: true, orderId: true, name: true, imageUrl: true, quantity: true },
  });
  const agg = new Map<string, MostOrderedProductRow & { orderIds: Set<string> }>();
  for (const l of lines) {
    const id = l.partId!;
    const row = agg.get(id) ?? { productId: id, title: l.name, imageUrl: l.imageUrl, units: 0, orders: 0, orderIds: new Set<string>() };
    row.units += l.quantity;
    row.orderIds.add(l.orderId);
    row.imageUrl ??= l.imageUrl;
    agg.set(id, row);
  }
  const top = [...agg.values()].sort((x, y) => y.units - x.units).slice(0, 6);
  if (top.length === 0) return [];
  const parts = await db.part.findMany({
    where: { id: { in: top.map((r) => r.productId) } },
    select: { id: true, name: true, images: { take: 1, orderBy: { position: "asc" }, select: { url: true } } },
  });
  const map = new Map(parts.map((p) => [p.id, p]));
  return top.map(({ orderIds, ...r }) => {
    const p = map.get(r.productId);
    return { ...r, title: p?.name ?? r.title, imageUrl: p?.images[0]?.url ?? r.imageUrl, orders: orderIds.size };
  });
}

// ────────────────────────────────────────────────────────────────────────────
// Recent orders + recent cart activity
// ────────────────────────────────────────────────────────────────────────────

export async function getRecentOrdersExtended(limit = 6, excludeInternal = false) {
  return db.order.findMany({
    where: internalOrderFilter(excludeInternal),
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      items: { select: { id: true } },
    },
  });
}

/**
 * Real cart-activity feed. Returns the latest events from the CartEvent log
 * (adds, removals, qty changes, checkouts, abandons, completions). Used by the
 * admin analytics page to show what shoppers are doing in real time,
 * regardless of whether they ever placed an order.
 *
 * When excludeInternal is on, we drop events tagged with an internal email
 * AND events from internal session IDs (some cart events are anonymous and
 * only carry a sessionId).
 */
export async function getRecentCartActivity(limit = 12, excludeInternal = false) {
  const sessionFilter = await internalSessionFilter(excludeInternal);
  const internalSessionIds =
    "sessionId" in sessionFilter
      ? ((sessionFilter as { sessionId: { notIn: string[] } }).sessionId.notIn ?? [])
      : [];

  return db.cartEvent.findMany({
    where: excludeInternal
      ? {
          AND: [
            { OR: [{ email: null }, { email: { notIn: EXCLUDED_EMAILS } }] },
            internalSessionIds.length > 0
              ? { OR: [{ sessionId: null }, { sessionId: { notIn: internalSessionIds } }] }
              : {},
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      part: { select: { slug: true, name: true } },
      user: { select: { id: true, email: true, name: true } },
    },
  });
}

// ────────────────────────────────────────────────────────────────────────────
// PageView channel classifier (best-effort, in-memory)
// ────────────────────────────────────────────────────────────────────────────

const SEARCH = ["google", "bing", "yahoo", "duckduckgo", "ecosia", "brave"];
// AI answer engines — sibling of AI_ENGINES in orderAttribution.ts (keep in
// sync). Checked before SEARCH/SOCIAL because gemini.google.com and
// edgeservices.bing.com sit under search hosts.
const AI = [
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
const SOCIAL = [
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

function classifyDomain(domain: string | null): string {
  if (!domain) return "Direct";
  if (AI.some((d) => domain === d || domain.endsWith(`.${d}`) || domain.endsWith(d))) return "AI";
  if (SOCIAL.some((d) => domain.endsWith(d))) return "Social";
  if (SEARCH.some((s) => domain.includes(s))) return "Organic";
  return "Referral";
}

export async function getTrafficChannelsFromViews(
  period: Period,
  excludeInternal = false,
): Promise<{ label: string; count: number }[]> {
  const b = getPeriodBounds(period);
  const sessionFilter = await internalSessionFilter(excludeInternal);
  const rows = await db.pageView.findMany({
    where: { createdAt: { gte: b.current.start, lt: b.current.end }, ...sessionFilter },
    select: { refererDomain: true },
  });
  const map = new Map<string, number>();
  for (const r of rows) {
    const k = classifyDomain(r.refererDomain);
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}

// ────────────────────────────────────────────────────────────────────────────
// Inventory snapshot
// ────────────────────────────────────────────────────────────────────────────

export async function getInventorySnapshot() {
  const [active, archived] = await Promise.all([
    db.part.count({ where: { active: true } }),
    db.part.count({ where: { active: false } }),
  ]);
  return { active, archived, total: active + archived };
}
