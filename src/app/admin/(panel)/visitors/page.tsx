import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function VisitorsPage() {
  await requirePath("/admin/visitors");

  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [total, humans, recentViews, visitors] = await Promise.all([
    db.visitor.count(),
    db.visitor.count({ where: { isBot: false } }),
    db.pageView.count({ where: { createdAt: { gte: dayAgo } } }),
    db.visitor.findMany({
      where: { isBot: false },
      orderBy: { lastSeenAt: "desc" },
      take: 100,
      select: {
        id: true,
        email: true,
        ipCity: true,
        ipRegion: true,
        ipCountry: true,
        isVpn: true,
        lastSeenAt: true,
        _count: { select: { pageViews: true } },
      },
    }),
  ]);

  return (
    <div>
      <PageHeader title="Visitors" subtitle="Anonymous sessions stitched by the durable cart cookie." />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:max-w-md sm:grid-cols-3">
        <StatCard label="Visitors" value={total} />
        <StatCard label="Humans" value={humans} accent />
        <StatCard label="Views (24h)" value={recentViews} />
      </div>

      {visitors.length === 0 ? (
        <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">No visitors recorded yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[620px] text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Location</th>
                <th className="px-4 py-2.5 font-medium">Identity</th>
                <th className="px-4 py-2.5 font-medium">Views</th>
                <th className="px-4 py-2.5 font-medium">Last seen</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {visitors.map((v) => (
                <tr key={v.id} className="hover:bg-muted/30">
                  <td className="px-4 py-2.5">
                    {[v.ipCity, v.ipRegion, v.ipCountry].filter(Boolean).join(", ") || "Unknown"}
                    {v.isVpn ? (
                      <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium uppercase text-amber-600 dark:text-amber-400">
                        VPN
                      </span>
                    ) : null}
                  </td>
                  <td className="max-w-[220px] truncate px-4 py-2.5 text-muted-foreground">
                    {v.email ?? "anonymous"}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">{v._count.pageViews}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {v.lastSeenAt.toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
