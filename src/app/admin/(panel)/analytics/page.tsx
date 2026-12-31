import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  await requirePath("/admin/analytics");

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [views, visitorGroups, orders7d, topPages, topReferrers] = await Promise.all([
    db.pageView.count({ where: { createdAt: { gte: since } } }),
    db.pageView.groupBy({
      by: ["visitorId"],
      where: { createdAt: { gte: since } },
    }),
    db.order.count({ where: { createdAt: { gte: since } } }),
    db.pageView.groupBy({
      by: ["path"],
      where: { createdAt: { gte: since } },
      _count: { _all: true },
      orderBy: { _count: { path: "desc" } },
      take: 12,
    }),
    db.pageView.groupBy({
      by: ["referrer"],
      where: { createdAt: { gte: since }, referrer: { not: null } },
      _count: { _all: true },
      orderBy: { _count: { referrer: "desc" } },
      take: 8,
    }),
  ]);

  const uniqueVisitors = visitorGroups.length;

  return (
    <div>
      <PageHeader
        title="Analytics"
        subtitle="Last 7 days. Human page views, bot traffic filtered out."
        action={
          <div className="flex gap-3 text-sm">
            <Link href="/admin/visitors" className="text-primary hover:underline">Visitors →</Link>
            <Link href="/admin/customers" className="text-primary hover:underline">Customers →</Link>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Page views" value={views} accent />
        <StatCard label="Unique visitors" value={uniqueVisitors} />
        <StatCard label="Orders" value={orders7d} />
        <StatCard
          label="Views / visitor"
          value={uniqueVisitors ? (views / uniqueVisitors).toFixed(1) : "0"}
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 font-display text-lg uppercase tracking-wide">Top pages</h2>
          {topPages.length === 0 ? (
            <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">No views yet.</p>
          ) : (
            <div className="divide-y rounded-lg border bg-card">
              {topPages.map((p) => (
                <div key={p.path} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                  <span className="min-w-0 truncate font-mono text-xs">{p.path}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{p._count._all}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 font-display text-lg uppercase tracking-wide">Top referrers</h2>
          {topReferrers.length === 0 ? (
            <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
              No referrers recorded yet.
            </p>
          ) : (
            <div className="divide-y rounded-lg border bg-card">
              {topReferrers.map((r) => (
                <div key={r.referrer} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                  <span className="min-w-0 truncate text-xs text-muted-foreground">{r.referrer}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{r._count._all}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
