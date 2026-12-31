import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/admin/ui";
import { MapPin, Smartphone, Bell, ShoppingCart, Mail } from "lucide-react";
import { cn } from "@/lib/utils";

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
        sessionId: true,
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

  // Resolve engagement "signals" for the visitors in view, keyed by session
  // (subscribe is keyed by email). One bounded query per signal table.
  const sessionIds = visitors.map((v) => v.sessionId);
  const emails = visitors.map((v) => v.email).filter((e): e is string => !!e);

  const [installs, pushSubs, cartAdds, subscribers] = await Promise.all([
    db.pwaInstall.findMany({ where: { sessionId: { in: sessionIds }, uninstalledAt: null }, select: { sessionId: true } }),
    db.pushSubscription.findMany({ where: { sessionId: { in: sessionIds }, active: true }, select: { sessionId: true } }),
    db.cartEvent.findMany({ where: { sessionId: { in: sessionIds }, type: "ADD" }, select: { sessionId: true }, distinct: ["sessionId"] }),
    emails.length
      ? db.newsletterSubscriber.findMany({ where: { email: { in: emails }, active: true }, select: { email: true } })
      : Promise.resolve([] as { email: string }[]),
  ]);

  const installedSet = new Set(installs.map((r) => r.sessionId));
  const notifySet = new Set(pushSubs.map((r) => r.sessionId).filter(Boolean) as string[]);
  const cartSet = new Set(cartAdds.map((r) => r.sessionId).filter(Boolean) as string[]);
  const subscriberSet = new Set(subscribers.map((r) => r.email.toLowerCase()));

  return (
    <div>
      <PageHeader title="Visitors" subtitle="Anonymous sessions stitched by the durable cart cookie. Bot fleets hidden." />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:max-w-md sm:grid-cols-3">
        <StatCard label="Visitors" value={total} />
        <StatCard label="Humans" value={humans} accent />
        <StatCard label="Views (24h)" value={recentViews} />
      </div>

      {visitors.length === 0 ? (
        <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">No visitors recorded yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[680px] text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Location</th>
                <th className="px-4 py-2.5 font-medium">Identity</th>
                <th className="px-4 py-2.5 font-medium">Signals</th>
                <th className="px-4 py-2.5 font-medium">Views</th>
                <th className="px-4 py-2.5 font-medium">Last seen</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {visitors.map((v) => {
                const hasLocation = Boolean(v.ipCity || v.ipRegion || v.ipCountry);
                const signals = [
                  { key: "location", on: hasLocation, Icon: MapPin, label: "Location known" },
                  { key: "install", on: installedSet.has(v.sessionId), Icon: Smartphone, label: "Installed the app" },
                  { key: "notify", on: notifySet.has(v.sessionId), Icon: Bell, label: "Notifications on" },
                  { key: "cart", on: cartSet.has(v.sessionId), Icon: ShoppingCart, label: "Added to cart" },
                  { key: "subscribe", on: v.email ? subscriberSet.has(v.email.toLowerCase()) : false, Icon: Mail, label: "Subscribed" },
                ];
                return (
                  <tr key={v.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5">
                      {[v.ipCity, v.ipRegion, v.ipCountry].filter(Boolean).join(", ") || "Unknown"}
                      {v.isVpn ? (
                        <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium uppercase text-amber-600 dark:text-amber-400">
                          VPN
                        </span>
                      ) : null}
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-2.5 text-muted-foreground">{v.email ?? "anonymous"}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        {signals.map(({ key, on, Icon, label }) => (
                          <span
                            key={key}
                            title={on ? label : `${label} — no`}
                            className={cn(
                              "grid size-6 place-items-center rounded-md",
                              on ? "bg-primary/10 text-primary" : "text-muted-foreground/25",
                            )}
                          >
                            <Icon className="size-3.5" aria-hidden />
                            <span className="sr-only">{on ? label : `${label}: no`}</span>
                          </span>
                        ))}
                      </div>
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
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
