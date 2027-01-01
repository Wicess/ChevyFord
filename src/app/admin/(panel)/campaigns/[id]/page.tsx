import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { notFound } from "next/navigation";
import { Globe, MonitorSmartphone, MousePointerClick, ShoppingCart, Smartphone } from "lucide-react";
import { db } from "@/lib/db";
import { CampaignForm } from "@/components/admin/campaign-form";
import { ShareLinkCopy } from "@/components/admin/share-link-copy";
import { formatPrice } from "@/lib/utils";
import { SITE_URL } from "@/lib/constants";

export const dynamic = "force-dynamic";

function publicUrl(slug: string): string {
  return `${SITE_URL}/r/${slug}`;
}

function topN(rows: { label: string }[], n = 5) {
  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.label || "Unknown", (counts.get(r.label || "Unknown") ?? 0) + 1);
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
}

export default async function EditCampaignPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePath("/admin/campaigns");
  const { id } = await params;
  const campaign = await db.campaign.findUnique({
    where: { id },
    include: {
      clicks: { orderBy: { createdAt: "desc" }, take: 200 },
      orders: {
        orderBy: { createdAt: "desc" },
        take: 25,
        select: {
          id: true,
          number: true,
          createdAt: true,
          email: true,
          totalCents: true,
          status: true,
        },
      },
    },
  });
  if (!campaign) notFound();

  const url = publicUrl(campaign.slug);
  const totalOrders = await db.order.count({
    where: { campaignId: campaign.id, hiddenFromStats: false },
  });
  const revenue = await db.order.aggregate({
    where: { campaignId: campaign.id, paymentDetailsState: "PAID", hiddenFromStats: false },
    _sum: { totalCents: true },
  });
  const revenueCents = revenue._sum.totalCents ?? 0;
  const clickCount = campaign.clicks.length;
  const cvr = clickCount > 0 ? (totalOrders / clickCount) * 100 : 0;

  const browsers = topN(campaign.clicks.map((c) => ({ label: c.browser ?? "Unknown" })));
  const devices = topN(campaign.clicks.map((c) => ({ label: c.device ?? "Unknown" })));
  const countries = topN(campaign.clicks.map((c) => ({ label: c.country ?? "—" })));

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Campaigns</p>
        <h1 className="text-2xl font-semibold tracking-tight">{campaign.name}</h1>
      </div>

      <div className="rounded-2xl border bg-card p-6 lg:max-w-3xl">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Share this link</p>
        <div className="mt-3">
          <ShareLinkCopy url={url} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Redirects to{" "}
          <code className="rounded bg-muted px-1 py-0.5">{campaign.destination}</code> with
          UTM tags appended.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Stat icon={<MousePointerClick className="size-4" />} label="Clicks (shown)" value={clickCount.toLocaleString()} />
        <Stat icon={<ShoppingCart className="size-4" />} label="Orders" value={totalOrders.toLocaleString()} />
        <Stat icon={<MousePointerClick className="size-4" />} label="CVR" value={`${cvr.toFixed(1)}%`} />
        <Stat icon={<ShoppingCart className="size-4" />} label="Paid revenue" value={formatPrice(revenueCents)} />
      </div>

      <CampaignForm
        mode={{ kind: "edit", id: campaign.id }}
        initial={{
          name: campaign.name,
          slug: campaign.slug,
          destination: campaign.destination,
          utmSource: campaign.utmSource,
          utmMedium: campaign.utmMedium,
          utmCampaign: campaign.utmCampaign,
          utmContent: campaign.utmContent,
          utmTerm: campaign.utmTerm,
          archived: campaign.archived,
        }}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Breakdown title="Browsers" icon={<MonitorSmartphone className="size-4" />} rows={browsers} />
        <Breakdown title="Devices" icon={<Smartphone className="size-4" />} rows={devices} />
        <Breakdown title="Countries" icon={<Globe className="size-4" />} rows={countries} />
      </div>

      <div className="rounded-2xl border bg-card">
        <div className="border-b px-4 py-4 sm:px-6">
          <h2 className="text-base font-semibold">Recent attributed orders</h2>
        </div>

        {/* Mobile: card layout */}
        <div className="space-y-3 p-4 md:hidden">
          {campaign.orders.map((o) => (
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
          {campaign.orders.length === 0 && (
            <p className="py-4 text-center text-sm text-zinc-500">
              No orders attributed to this campaign yet.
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
            {campaign.orders.map((o) => (
              <tr key={o.id} className="hover:bg-muted/30">
                <td className="px-4 py-2">
                  <Link href={`/admin/orders/${o.id}`} className="font-semibold hover:text-brand-torch">
                    {o.number}
                  </Link>
                </td>
                <td className="px-4 py-2 text-xs text-muted-foreground">{o.email}</td>
                <td className="px-4 py-2 text-xs">{o.status}</td>
                <td className="px-4 py-2 text-xs text-muted-foreground">
                  {new Date(o.createdAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-2 text-right font-bold">{formatPrice(o.totalCents)}</td>
              </tr>
            ))}
            {campaign.orders.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">
                  No orders attributed to this campaign yet.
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

function Breakdown({
  title,
  icon,
  rows,
}: {
  title: string;
  icon: React.ReactNode;
  rows: [string, number][];
}) {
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
                <span className="font-semibold">{label}</span>
                <span className="tabular-nums text-muted-foreground">
                  {n} · {pct}%
                </span>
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
