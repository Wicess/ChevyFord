import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { notFound } from "next/navigation";
import {
  Globe,
  MonitorSmartphone,
  MousePointerClick,
  ShoppingCart,
  Smartphone,
  Users,
  DollarSign,
} from "lucide-react";
import { db } from "@/lib/db";
import { ShareLinkCopy } from "@/components/admin/share-link-copy";
import { formatPrice } from "@/lib/utils";
import { SITE_URL } from "@/lib/constants";

export const dynamic = "force-dynamic";

function topN(rows: { label: string }[], n = 6) {
  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.label || "Unknown", (counts.get(r.label || "Unknown") ?? 0) + 1);
  return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, n);
}

export default async function PromoterDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePath("/admin/promoters");
  const { id } = await params;
  const promoter = await db.promoter.findUnique({
    where: { id },
    include: {
      campaigns: { orderBy: { createdAt: "asc" }, select: { id: true, slug: true, name: true, destination: true, archived: true } },
    },
  });
  if (!promoter) notFound();

  const campaignIds = promoter.campaigns.map((c) => c.id);

  const [clicks, clickCount, uniqueRows, totalOrders, revenue, orders] = await Promise.all([
    db.campaignClick.findMany({
      where: { campaignId: { in: campaignIds } },
      orderBy: { createdAt: "desc" },
      take: 500,
      select: { sessionId: true, country: true, city: true, device: true, browser: true, referer: true },
    }),
    db.campaignClick.count({ where: { campaignId: { in: campaignIds } } }),
    db.campaignClick.groupBy({
      by: ["sessionId"],
      where: { campaignId: { in: campaignIds }, sessionId: { not: null } },
    }),
    db.order.count({ where: { promoterId: promoter.id, hiddenFromStats: false } }),
    db.order.aggregate({ where: { promoterId: promoter.id, paymentDetailsState: "PAID", hiddenFromStats: false }, _sum: { totalCents: true } }),
    db.order.findMany({
      where: { promoterId: promoter.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, number: true, createdAt: true, email: true, totalCents: true, status: true, channel: true },
    }),
  ]);

  const revenueCents = revenue._sum.totalCents ?? 0;
  const uniqueVisitors = uniqueRows.length;
  const cvr = clickCount > 0 ? (totalOrders / clickCount) * 100 : 0;

  const countries = topN(clicks.map((c) => ({ label: c.country ?? "—" })));
  const devices = topN(clicks.map((c) => ({ label: c.device ?? "Unknown" })));
  const browsers = topN(clicks.map((c) => ({ label: c.browser ?? "Unknown" })));
  const sources = topN(
    clicks.map((c) => {
      try {
        return { label: c.referer ? new URL(c.referer).hostname.replace(/^www\./, "") : "Direct / app" };
      } catch {
        return { label: "Direct / app" };
      }
    }),
  );

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <Link href="/admin/promoters" className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-brand-torch">
          ← Promoters
        </Link>
        <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Users className="size-6" /> {promoter.name}
        </h1>
        {promoter.email && <p className="text-sm text-muted-foreground">{promoter.email}</p>}
      </div>

      {/* Shareable link(s) */}
      <div className="rounded-2xl border bg-card p-6 lg:max-w-3xl">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {promoter.campaigns.length > 1 ? "Their tracking links" : "Their tracking link"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Send this to {promoter.name}. Every click, repeat visit (recognised for 30 days), and order
          under it is attributed to them.
        </p>
        <div className="mt-3 space-y-3">
          {promoter.campaigns.filter((c) => !c.archived).map((c) => (
            <div key={c.id}>
              <ShareLinkCopy url={`${SITE_URL}/r/${c.slug}`} />
              <p className="mt-1 text-[11px] text-muted-foreground">
                → sends to <code className="rounded bg-muted px-1 py-0.5">{c.destination}</code>
                {" · "}
                <Link href={`/admin/campaigns/${c.id}`} className="hover:text-brand-torch">edit link ↗</Link>
              </p>
            </div>
          ))}
          {promoter.campaigns.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No link yet — <Link href="/admin/campaigns/new" className="font-semibold hover:text-brand-torch">create one</Link> and assign this promoter.
            </p>
          )}
        </div>
      </div>

      {/* Rollup stats */}
      <div className="grid gap-4 sm:grid-cols-5">
        <Stat icon={<MousePointerClick className="size-4" />} label="Clicks" value={clickCount.toLocaleString()} />
        <Stat icon={<Users className="size-4" />} label="Unique visitors" value={uniqueVisitors.toLocaleString()} />
        <Stat icon={<ShoppingCart className="size-4" />} label="Orders" value={totalOrders.toLocaleString()} />
        <Stat icon={<MousePointerClick className="size-4" />} label="CVR" value={`${cvr.toFixed(1)}%`} />
        <Stat icon={<DollarSign className="size-4" />} label="Paid revenue" value={formatPrice(revenueCents)} />
      </div>

      {/* Where visitors come from */}
      <div className="grid gap-4 lg:grid-cols-4">
        <Breakdown title="Countries" icon={<Globe className="size-4" />} rows={countries} />
        <Breakdown title="Comes from" icon={<Globe className="size-4" />} rows={sources} />
        <Breakdown title="Devices" icon={<Smartphone className="size-4" />} rows={devices} />
        <Breakdown title="Browsers" icon={<MonitorSmartphone className="size-4" />} rows={browsers} />
      </div>

      {/* Attributed orders */}
      <div className="rounded-2xl border bg-card">
        <div className="border-b px-4 py-4 sm:px-6">
          <h2 className="text-base font-semibold">Orders attributed to {promoter.name}</h2>
        </div>

        {/* Mobile: card layout */}
        <div className="space-y-3 p-4 md:hidden">
          {orders.map((o) => (
            <div
              key={o.id}
              className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
            >
              <div className="flex items-start justify-between gap-2">
                <Link href={`/admin/orders/${o.id}`} className="min-w-0 truncate font-semibold hover:text-brand-torch">
                  {o.number}
                </Link>
                <span className="shrink-0 font-bold">{formatPrice(o.totalCents)}</span>
              </div>
              <div className="mt-1 truncate text-xs text-zinc-500">{o.email}</div>
              <div className="mt-1 text-xs text-zinc-500">
                {o.status} · {new Date(o.createdAt).toLocaleDateString()}
              </div>
            </div>
          ))}
          {orders.length === 0 && (
            <p className="py-4 text-center text-sm text-zinc-500">
              No orders attributed to {promoter.name} yet.
            </p>
          )}
        </div>

        <table className="hidden w-full text-sm md:table">
          <thead className="bg-muted/40 text-left text-[11px] font-bold uppercase tracking-wider">
            <tr>
              <th className="px-4 py-2">Order</th>
              <th className="px-4 py-2">Email</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Date</th>
              <th className="px-4 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-muted/30">
                <td className="px-4 py-2">
                  <Link href={`/admin/orders/${o.id}`} className="font-semibold hover:text-brand-torch">{o.number}</Link>
                </td>
                <td className="px-4 py-2 text-xs text-muted-foreground">{o.email}</td>
                <td className="px-4 py-2 text-xs">{o.status}</td>
                <td className="px-4 py-2 text-xs text-muted-foreground">{new Date(o.createdAt).toLocaleDateString()}</td>
                <td className="px-4 py-2 text-right font-bold">{formatPrice(o.totalCents)}</td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">
                  No orders attributed to {promoter.name} yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function Breakdown({ title, icon, rows }: { title: string; icon: React.ReactNode; rows: [string, number][] }) {
  const total = rows.reduce((s, [, n]) => s + n, 0);
  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
        {icon}
        {title}
      </div>
      <div className="mt-3 space-y-2">
        {rows.length === 0 && <p className="text-xs text-muted-foreground">No data yet.</p>}
        {rows.map(([label, n]) => {
          const pct = total === 0 ? 0 : Math.round((n / total) * 100);
          return (
            <div key={label}>
              <div className="flex items-center justify-between text-xs">
                <span className="truncate font-semibold">{label}</span>
                <span className="tabular-nums text-muted-foreground">{n} · {pct}%</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-brand-torch" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
