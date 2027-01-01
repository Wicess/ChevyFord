import Link from "next/link";
import {
  Bell,
  Bot,
  ChevronRight,
  Globe,
  Mail,
  ShoppingBag,
  Smartphone,
  UserRound,
  Users,
  Wrench,
} from "lucide-react";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { countryName } from "@/lib/country-names";
import {
  externalTrafficFilter,
  internalTrafficFilter,
  INTERNAL_COUNTRIES,
} from "@/lib/internal-traffic";
import { getVisitorTrend } from "@/lib/visitor-trend";
import { ClusterCards, ClusterRows } from "./visitor-clusters";
import { VisitorTrendCard } from "./visitor-trend-card";
import { AutoRefresh } from "@/components/admin/auto-refresh";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

function topN(values: (string | null | undefined)[], n = 5): [string, number][] {
  const counts = new Map<string, number>();
  for (const v of values) {
    const k = (v && v.trim()) || "Unknown";
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
}

// ── Visitor de-duplication (display only) ──────────────────────────────────
// iOS in-app browsers / Private Browsing hand us a fresh amp_sid cookie on
// every visit, so one human shows up as many Visitor rows. There's no stable
// identifier to stitch them at write time, but we CAN cluster them for the
// admin's eyes: rows sharing an email — or, when anonymous, the same
// geo + device fingerprint — are almost certainly the same person. This is
// purely visual; the underlying rows are left untouched.
type Clusterable = {
  id: string;
  sessionId: string;
  email: string | null;
  ipCountry: string | null;
  ipRegion: string | null;
  ipCity: string | null;
  device: string | null;
  browser: string | null;
  os: string | null;
  lastSeenAt: Date;
};

function fingerprint(v: Clusterable): string {
  if (v.email) return `email:${v.email.toLowerCase()}`;
  const hasGeo = !!(v.ipCity || v.ipRegion);
  const hasDevice = !!(v.device || v.browser || v.os);
  // Not enough signal to confidently call it the same person — keep it solo.
  if (!hasGeo || !hasDevice) return `solo:${v.sessionId}`;
  return (
    "fp:" +
    [v.ipCountry, v.ipRegion, v.ipCity, v.device, v.browser, v.os]
      .map((s) => (s ?? "").toLowerCase().trim())
      .join("|")
  );
}

function clusterVisitors<T extends Clusterable>(
  list: T[],
): { key: string; rep: T; members: T[] }[] {
  const map = new Map<string, T[]>();
  for (const v of list) {
    const key = fingerprint(v);
    const arr = map.get(key);
    if (arr) arr.push(v);
    else map.set(key, [v]);
  }
  const clusters = Array.from(map.entries()).map(([key, members]) => {
    members.sort((a, b) => b.lastSeenAt.getTime() - a.lastSeenAt.getTime());
    return { key, rep: members[0]!, members };
  });
  clusters.sort((a, b) => b.rep.lastSeenAt.getTime() - a.rep.lastSeenAt.getTime());
  return clusters;
}

export default async function AdminVisitorsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; bots?: string; win?: string }>;
}) {
  await requirePath("/admin/visitors");
  const { q: rawQuery, page: rawPage, bots: rawBots, win: rawWin } = await searchParams;
  const query = rawQuery?.trim() ?? "";
  const showBots = rawBots === "1";
  // Window filter: "new" = first seen in last 24h; "active" = active (last
  // seen) in the last 24h — i.e. ALL site visitors in 24h, not just new ones;
  // "team" = internal traffic only, the rows the KPIs above deliberately skip.
  const win =
    rawWin === "new" || rawWin === "active" || rawWin === "team" ? rawWin : "";
  const page = Math.max(1, Number(rawPage) || 1);
  const skip = (page - 1) * PAGE_SIZE;
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

  // Likely-bot rows (datacenter crawler fleets) are hidden by default so the
  // list and KPIs reflect humans; ?bots=1 shows everything.
  const humanFilter = showBots ? {} : { isBot: false };
  // Team traffic (see lib/internal-traffic.ts) is stripped from every headline
  // number — it's real people on real devices, but it's US, not customers, and
  // a couple of team sessions with hundreds of pageviews each skew the counts.
  // The LIST below intentionally does NOT apply this: team rows stay visible,
  // badged, with their own KPI, so the numbers are auditable rather than magic.
  const customerOnly = externalTrafficFilter();
  const winFilter =
    win === "new"
      ? { firstSeenAt: { gte: dayAgo } }
      : win === "active"
        ? { lastSeenAt: { gte: dayAgo } }
        : win === "team"
          ? internalTrafficFilter()
          : {};

  const where = {
    AND: [
      humanFilter,
      winFilter,
      query
        ? {
            OR: [
              { email: { contains: query, mode: "insensitive" as const } },
              { sessionId: { startsWith: query } },
              { ipCountry: { equals: query.toUpperCase() } },
            ],
          }
        : {},
    ],
  };

  /** Customer-only count: team rows excluded, plus whatever else is asked for. */
  const customerCount = (extra: Record<string, unknown> = {}) =>
    db.visitor.count({ where: { AND: [customerOnly, humanFilter, extra] } });

  const [
    visitors,
    total,
    allTotal,
    newToday,
    active24h,
    returning,
    withEmail,
    installed,
    subscribed,
    ordered,
    botCount,
    teamCount,
    trend,
  ] = await Promise.all([
    db.visitor.findMany({
      where,
      orderBy: { lastSeenAt: "desc" },
      take: PAGE_SIZE,
      skip,
    }),
    db.visitor.count({ where }),
    customerCount(),
    customerCount({ firstSeenAt: { gte: dayAgo } }),
    customerCount({ lastSeenAt: { gte: dayAgo } }),
    customerCount({ sessionCount: { gt: 1 } }),
    customerCount({ email: { not: null } }),
    customerCount({ pwaInstalledAt: { not: null } }),
    customerCount({ pushSubscribedAt: { not: null } }),
    customerCount({ firstOrderAt: { not: null } }),
    db.visitor.count({ where: { isBot: true } }),
    db.visitor.count({ where: { AND: [internalTrafficFilter(), humanFilter] } }),
    getVisitorTrend(14),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Mix reflects customers only, for the same reason the KPIs do — otherwise
  // the team's own country sits permanently near the top of the country chart.
  const recent = await db.visitor.findMany({
    where: { AND: [customerOnly, humanFilter] },
    select: { ipCountry: true, firstRefererDomain: true, firstUtmSource: true },
    take: 1000,
    orderBy: { lastSeenAt: "desc" },
  });
  const byCountry = topN(recent.map((v) => v.ipCountry));
  const byReferer = topN(
    recent.map((v) => v.firstUtmSource ?? v.firstRefererDomain ?? "(direct)"),
  );

  // Build a KPI filter link preserving the current search + bots toggle.
  const winHref = (w: "" | "new" | "active" | "team") => {
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (showBots) p.set("bots", "1");
    if (w) p.set("win", w);
    const qs = p.toString();
    return `/admin/visitors${qs ? `?${qs}` : ""}`;
  };

  // Paging must carry the active window too, or page 2 of "Team" silently
  // reverts to everyone.
  const pageHref = (n: number) => {
    const p = new URLSearchParams();
    if (query) p.set("q", query);
    if (showBots) p.set("bots", "1");
    if (win) p.set("win", win);
    if (n > 1) p.set("page", String(n));
    const qs = p.toString();
    return `/admin/visitors${qs ? `?${qs}` : ""}`;
  };

  return (
    <div className="space-y-5 p-4 sm:p-6 lg:p-8">
      {/* force-dynamic only re-renders the SERVER; Next's client Router Cache
          can still replay a stale payload, which is why this page used to need
          a hard reload to show recent hits. */}
      <AutoRefresh intervalSeconds={45} />
      {/* Header */}
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Visitors</h1>
          <Link
            href={`/admin/visitors?${new URLSearchParams({ ...(query ? { q: query } : {}), ...(showBots ? {} : { bots: "1" }) }).toString()}`}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors ${
              showBots
                ? "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100"
                : "border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-700"
            }`}
          >
            <Bot className="size-3.5" />
            {showBots ? `Showing bots — hide (${botCount})` : `Show ${botCount} likely bots`}
          </Link>
        </div>
        <p className="text-xs text-muted-foreground sm:text-sm">
          Every visit, identity & event stitched into one timeline per device.
          {!showBots && botCount > 0 && (
            <span className="text-zinc-400"> Crawler-pattern visitors are hidden.</span>
          )}
          {teamCount > 0 && (
            <span className="text-zinc-400">
              {" "}
              Counts exclude team traffic ({INTERNAL_COUNTRIES.join(", ")}) — still listed
              below, badged Team.
            </span>
          )}
        </p>
      </div>

      {/* Week-over-week first — the 24h counters below are list filters, not a
          health signal, and reading them day-to-day is what misleads. */}
      <VisitorTrendCard trend={trend} />

      {/* KPI strip — tight 10-up on desktop, 2-up scroll on mobile */}
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:overflow-visible sm:px-0">
        <div className="flex min-w-max gap-2 sm:grid sm:min-w-0 sm:grid-cols-4 sm:gap-3 lg:grid-cols-10">
          <Kpi tone="violet" label="Total" value={allTotal} icon={<Users className="size-3.5" />} href={winHref("")} active={win === ""} />
          <Kpi tone="sky" label="New 24h" value={newToday} icon={<UserRound className="size-3.5" />} href={winHref("new")} active={win === "new"} />
          <Kpi tone="cyan" label="Active 24h" value={active24h} icon={<Globe className="size-3.5" />} href={winHref("active")} active={win === "active"} />
          <Kpi tone="emerald" label="Returning" value={returning} icon={<ChevronRight className="size-3.5" />} />
          <Kpi tone="amber" label="Email" value={withEmail} icon={<Mail className="size-3.5" />} />
          <Kpi tone="indigo" label="PWA" value={installed} icon={<Smartphone className="size-3.5" />} />
          <Kpi tone="rose" label="Push" value={subscribed} icon={<Bell className="size-3.5" />} />
          <Kpi tone="emerald" label="Buyers" value={ordered} icon={<ShoppingBag className="size-3.5" />} />
          <Kpi tone="zinc" label="Bots" value={botCount} icon={<Bot className="size-3.5" />} />
          <Kpi
            tone="slate"
            label="Team"
            value={teamCount}
            icon={<Wrench className="size-3.5" />}
            href={winHref("team")}
            active={win === "team"}
            hint="Internal traffic — excluded from every other number here. Click to list it."
          />
        </div>
      </div>

      {win === "team" && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600 ring-1 ring-slate-200 sm:text-xs">
          Showing <strong>team traffic only</strong> ({INTERNAL_COUNTRIES.join(", ")}). These
          visits are real, but they&apos;re yours — they&apos;re left out of Total, New,
          Active, Returning, Buyers and the Mix breakdown so the headline numbers track
          customers.
        </p>
      )}

      {/* Country + Source — collapsed by default; click to expand */}
      <details className="group rounded-xl border bg-card sm:open:[&_summary]:border-b">
        <summary className="flex cursor-pointer items-center justify-between gap-2 px-4 py-3 text-xs font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground">
          <span className="inline-flex items-center gap-2">
            <Globe className="size-3.5" /> Mix
          </span>
          <ChevronRight className="size-4 transition-transform group-open:rotate-90" />
        </summary>
        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:gap-4">
          <MixBlock title="Country" rows={byCountry} transform={countryName} />
          <MixBlock title="Source" rows={byReferer} />
        </div>
      </details>

      {/* Search */}
      <form className="flex items-center gap-2" action="/admin/visitors">
        {showBots && <input type="hidden" name="bots" value="1" />}
        {win && <input type="hidden" name="win" value={win} />}
        <input
          type="text"
          name="q"
          defaultValue={query}
          placeholder="Email, country (US), or session…"
          className="h-10 flex-1 rounded-lg border border-zinc-200 bg-white px-3 text-sm focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
        />
        <button
          type="submit"
          className="shrink-0 rounded-lg bg-brand-carbon px-3 py-2 text-sm font-bold text-white transition-colors hover:bg-brand-torch"
        >
          Search
        </button>
        {query && (
          <Link
            href="/admin/visitors"
            className="shrink-0 px-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            Clear
          </Link>
        )}
      </form>

      {/* Table — desktop */}
      <div className="hidden overflow-hidden rounded-xl border bg-card lg:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-[10px] font-bold uppercase tracking-wider">
            <tr>
              <th className="px-3 py-2.5">Visitor</th>
              <th className="px-3 py-2.5">Email</th>
              <th className="px-3 py-2.5">Location</th>
              <th className="px-3 py-2.5">Device</th>
              <th className="px-3 py-2.5">Source</th>
              <th className="px-3 py-2.5 text-right">Sess.</th>
              <th className="px-3 py-2.5 text-right">Views</th>
              <th className="px-3 py-2.5">Signals</th>
              <th className="px-3 py-2.5 text-right">Last</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {visitors.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-16 text-center text-sm text-muted-foreground">
                  No visitors found.
                </td>
              </tr>
            ) : (
              clusterVisitors(visitors).map((cluster) => (
                <ClusterRows key={cluster.key} cluster={cluster} />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-2 lg:hidden">
        {visitors.length === 0 ? (
          <div className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
            No visitors found.
          </div>
        ) : (
          clusterVisitors(visitors).map((cluster) => (
            <ClusterCards key={cluster.key} cluster={cluster} />
          ))
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>
            Page <strong>{page}</strong> / {totalPages} · {total.toLocaleString()} total
          </span>
          <div className="flex gap-1.5">
            {page > 1 && (
              <Link
                href={pageHref(page - 1)}
                className="rounded-md border bg-white px-2.5 py-1 font-semibold hover:border-brand-torch hover:text-brand-torch"
              >
                ←
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={pageHref(page + 1)}
                className="rounded-md border bg-white px-2.5 py-1 font-semibold hover:border-brand-torch hover:text-brand-torch"
              >
                →
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Kpi({
  icon,
  label,
  value,
  tone,
  href,
  active,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  tone: "violet" | "sky" | "cyan" | "emerald" | "amber" | "indigo" | "rose" | "zinc" | "slate";
  href?: string;
  active?: boolean;
  hint?: string;
}) {
  const tones: Record<typeof tone, { fg: string; bg: string; ring: string }> = {
    violet: { fg: "text-rose-600", bg: "bg-rose-50", ring: "ring-rose-100" },
    sky: { fg: "text-sky-600", bg: "bg-sky-50", ring: "ring-sky-100" },
    cyan: { fg: "text-cyan-600", bg: "bg-cyan-50", ring: "ring-cyan-100" },
    emerald: { fg: "text-emerald-600", bg: "bg-emerald-50", ring: "ring-emerald-100" },
    amber: { fg: "text-amber-600", bg: "bg-amber-50", ring: "ring-amber-100" },
    indigo: { fg: "text-indigo-600", bg: "bg-indigo-50", ring: "ring-indigo-100" },
    rose: { fg: "text-rose-600", bg: "bg-rose-50", ring: "ring-rose-100" },
    zinc: { fg: "text-zinc-500", bg: "bg-zinc-100", ring: "ring-zinc-200" },
    slate: { fg: "text-slate-600", bg: "bg-slate-100", ring: "ring-slate-200" },
  };
  const t = tones[tone];
  const cls = `block min-w-[5.5rem] rounded-lg bg-white p-2.5 ring-1 transition-shadow hover:shadow-md sm:min-w-0 ${
    active ? `ring-2 ${t.fg.replace("text-", "ring-")}` : t.ring
  }`;
  const inner = (
    <>
      <div className="flex items-center gap-1.5">
        <span className={`inline-grid size-6 place-items-center rounded ${t.bg} ${t.fg}`}>{icon}</span>
        <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">{label}</p>
      </div>
      <div className={`mt-1 text-xl font-extrabold tabular-nums ${t.fg}`}>{value.toLocaleString()}</div>
    </>
  );
  return href ? (
    <Link href={href} className={cls} title={hint}>
      {inner}
    </Link>
  ) : (
    <div className={cls} title={hint}>
      {inner}
    </div>
  );
}

function MixBlock({
  title,
  rows,
  transform,
}: {
  title: string;
  rows: [string, number][];
  transform?: (s: string) => string;
}) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">{title}</p>
      <ul className="mt-1.5 divide-y divide-zinc-100">
        {rows.length === 0 ? (
          <li className="py-2 text-xs text-zinc-400">No data yet</li>
        ) : (
          rows.map(([k, n]) => (
            <li key={k} className="flex items-center justify-between py-1.5 text-xs">
              <span className="truncate font-medium text-zinc-800">
                {transform ? transform(k) : k}
              </span>
              <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold tabular-nums text-zinc-700">
                {n}
              </span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
