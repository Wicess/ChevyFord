import "server-only";
import { Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { EXCLUDED_EMAILS, INTERNAL_COUNTRIES } from "@/lib/internal-traffic";

/**
 * All-time records for the admin dashboard — the best day for visitors, new
 * visitors, page views and orders, and the best week for confirmed orders —
 * each beside how today (or this week) is doing against it.
 *
 * Nothing is stored: a record is the maximum over history, so the moment today
 * beats it, today IS the record. A tie doesn't count — the day that set it
 * first keeps it until it's beaten.
 *
 * Days and weeks are US Eastern (the buyers are American); weeks start Monday.
 * Customers only: crawler-flagged sessions and team traffic (INTERNAL_COUNTRIES)
 * are left out of visitor numbers, team emails out of order numbers.
 *
 * Compute cost (Neon bills for every minute it's awake): history BEFORE today
 * can't change, so the full-table pass over it is cached for an hour, keyed by
 * the date so midnight rolls it over. Only today's / this week's numbers are
 * queried on each load, as createdAt range scans off the indexes.
 */

export type DayRecord = { date: string; value: number };

export type Records = {
  visitors: { best: DayRecord | null; bestNew: number; today: number; todayNew: number };
  newVisitors: { best: DayRecord | null; today: number };
  pageViews: { best: DayRecord | null; today: number };
  orders: { best: DayRecord | null; bestPaid: number; today: number };
  paidWeek: { best: DayRecord | null; thisWeek: number };
  today: string;
  weekStart: string;
};

const TZ = "America/New_York";
const team = Prisma.join([...INTERNAL_COUNTRIES]);
const staff = Prisma.join([...EXCLUDED_EMAILS]);

/** US Eastern calendar day of a stored (UTC) timestamp. */
const localDay = (col: Prisma.Sql) => Prisma.sql`((${col} AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date`;
/** Eastern midnight of `today` / of this week's Monday, as the UTC instant the columns store. */
const dayStart = (today: string) => Prisma.sql`((${today}::date)::timestamp AT TIME ZONE ${TZ}) AT TIME ZONE 'UTC'`;
const weekStartTs = (today: string) =>
  Prisma.sql`(date_trunc('week', ${today}::date)::timestamp AT TIME ZONE ${TZ}) AT TIME ZONE 'UTC'`;

// AMPD schema: PageView → Visitor by visitorId; bot flag is "isBot", geo is "ipCountry".
const realPageView = Prisma.sql`COALESCE(v."isBot", false) = false
  AND COALESCE(v."ipCountry", '') NOT IN (${team})`;
const realVisitor = Prisma.sql`"isBot" = false AND COALESCE("ipCountry", '') NOT IN (${team})`;
// Paid = the owner confirmed payment (manual rails) or the card rail settled.
const paid = Prisma.sql`("paymentDetailsState" = 'PAID' OR "paidAt" IS NOT NULL)`;
const realOrder = Prisma.sql`lower("email") NOT IN (${staff})`;

type Past = {
  visitors: DayRecord | null;
  visitorsNew: number;
  newVisitors: DayRecord | null;
  pageViews: DayRecord | null;
  orders: DayRecord | null;
  ordersPaid: number;
  paidWeek: DayRecord | null;
};

/** Highest value; on a tie the EARLIER date keeps the record. */
function best<T extends { d: string }>(rows: T[], pick: (r: T) => number): DayRecord | null {
  let top: DayRecord | null = null;
  for (const r of [...rows].sort((a, b) => a.d.localeCompare(b.d))) {
    const v = pick(r);
    if (v > 0 && (!top || v > top.value)) top = { date: r.d, value: v };
  }
  return top;
}

/** Records set before today (weeks: before this week). Cached an hour per date. */
const pastRecords = unstable_cache(
  async (today: string): Promise<Past> => {
    const [traffic, fresh, orders, weeks] = await Promise.all([
      db.$queryRaw<{ d: string; pv: number; visitors: number }[]>`
        SELECT to_char(${localDay(Prisma.sql`pv."createdAt"`)}, 'YYYY-MM-DD') AS d,
               count(*)::int AS pv, count(DISTINCT pv."visitorId")::int AS visitors
        FROM "PageView" pv LEFT JOIN "Visitor" v ON v."id" = pv."visitorId"
        WHERE pv."createdAt" < ${dayStart(today)} AND ${realPageView}
        GROUP BY 1`,
      db.$queryRaw<{ d: string; n: number }[]>`
        SELECT to_char(${localDay(Prisma.sql`"firstSeenAt"`)}, 'YYYY-MM-DD') AS d, count(*)::int AS n
        FROM "Visitor" WHERE "firstSeenAt" < ${dayStart(today)} AND ${realVisitor}
        GROUP BY 1`,
      db.$queryRaw<{ d: string; n: number; paid: number }[]>`
        SELECT to_char(${localDay(Prisma.sql`"createdAt"`)}, 'YYYY-MM-DD') AS d,
               count(*)::int AS n, count(*) FILTER (WHERE ${paid})::int AS paid
        FROM "Order" WHERE "createdAt" < ${dayStart(today)} AND ${realOrder}
        GROUP BY 1`,
      db.$queryRaw<{ d: string; n: number }[]>`
        SELECT to_char(date_trunc('week', ${localDay(Prisma.sql`"createdAt"`)}), 'YYYY-MM-DD') AS d, count(*)::int AS n
        FROM "Order" WHERE "createdAt" < ${weekStartTs(today)} AND ${paid} AND ${realOrder}
        GROUP BY 1`,
    ]);
    const visitors = best(traffic, (r) => r.visitors);
    const ordersBest = best(orders, (r) => r.n);
    return {
      visitors,
      visitorsNew: visitors ? fresh.find((r) => r.d === visitors.date)?.n ?? 0 : 0,
      newVisitors: best(fresh, (r) => r.n),
      pageViews: best(traffic, (r) => r.pv),
      orders: ordersBest,
      ordersPaid: ordersBest ? orders.find((r) => r.d === ordersBest.date)?.paid ?? 0 : 0,
      paidWeek: best(weeks, (r) => r.n),
    };
  },
  ["amp-admin-all-time-records"],
  { revalidate: 3600 },
);

/** Today's (and this week's) running numbers — small indexed range scans. */
async function currentNumbers(today: string) {
  const [row] = await db.$queryRaw<
    { visitors: number; pv: number; fresh: number; orders: number; paidToday: number; paidWeek: number }[]
  >`
    SELECT
      (SELECT count(DISTINCT pv."visitorId")::int FROM "PageView" pv LEFT JOIN "Visitor" v ON v."id" = pv."visitorId"
         WHERE pv."createdAt" >= ${dayStart(today)} AND ${realPageView}) AS "visitors",
      (SELECT count(*)::int FROM "PageView" pv LEFT JOIN "Visitor" v ON v."id" = pv."visitorId"
         WHERE pv."createdAt" >= ${dayStart(today)} AND ${realPageView}) AS "pv",
      (SELECT count(*)::int FROM "Visitor" WHERE "firstSeenAt" >= ${dayStart(today)} AND ${realVisitor}) AS "fresh",
      (SELECT count(*)::int FROM "Order" WHERE "createdAt" >= ${dayStart(today)} AND ${realOrder}) AS "orders",
      (SELECT count(*)::int FROM "Order" WHERE "createdAt" >= ${dayStart(today)} AND ${paid} AND ${realOrder}) AS "paidToday",
      (SELECT count(*)::int FROM "Order" WHERE "createdAt" >= ${weekStartTs(today)} AND ${paid} AND ${realOrder}) AS "paidWeek"`;
  return row;
}

function mondayOf(ymd: string): string {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** The old record, or the current period if it has strictly beaten it. */
function merge(prev: DayRecord | null, current: number, date: string): DayRecord | null {
  return current > 0 && current > (prev?.value ?? 0) ? { date, value: current } : prev;
}

export async function getRecords(now = new Date()): Promise<Records> {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now); // YYYY-MM-DD
  const weekStart = mondayOf(today);
  const [past, cur] = await Promise.all([pastRecords(today), currentNumbers(today)]);

  const visitorsBest = merge(past.visitors, cur.visitors, today);
  const ordersBest = merge(past.orders, cur.orders, today);
  return {
    visitors: {
      best: visitorsBest,
      bestNew: visitorsBest?.date === today ? cur.fresh : past.visitorsNew,
      today: cur.visitors,
      todayNew: cur.fresh,
    },
    newVisitors: { best: merge(past.newVisitors, cur.fresh, today), today: cur.fresh },
    pageViews: { best: merge(past.pageViews, cur.pv, today), today: cur.pv },
    orders: { best: ordersBest, bestPaid: ordersBest?.date === today ? cur.paidToday : past.ordersPaid, today: cur.orders },
    paidWeek: { best: merge(past.paidWeek, cur.paidWeek, weekStart), thisWeek: cur.paidWeek },
    today,
    weekStart,
  };
}
