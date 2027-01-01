import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { Users, MousePointerClick, ShoppingCart, DollarSign } from "lucide-react";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import { PromoterCreateForm } from "@/components/admin/promoter-create-form";

export const dynamic = "force-dynamic";

/**
 * Promoters overview — every person you've handed a referral link to, with a
 * rollup of the traffic and sales attributed to them. Click through for the
 * shareable link + full breakdown.
 */
export default async function PromotersPage() {
  await requirePath("/admin/promoters");
  const promoters = await db.promoter.findMany({
    where: { archived: false },
    orderBy: { createdAt: "desc" },
    include: { campaigns: { select: { id: true } } },
  });

  // Clicks per promoter (via their campaigns) and orders/revenue (stamped
  // directly on the order as promoterId) — two grouped queries, no N+1.
  const campaignToPromoter = new Map<string, string>();
  for (const p of promoters) for (const c of p.campaigns) campaignToPromoter.set(c.id, p.id);

  const clickRows = await db.campaignClick.groupBy({
    by: ["campaignId"],
    where: { campaignId: { in: [...campaignToPromoter.keys()] } },
    _count: { _all: true },
  });
  const clicksByPromoter = new Map<string, number>();
  for (const r of clickRows) {
    const pid = campaignToPromoter.get(r.campaignId);
    if (pid) clicksByPromoter.set(pid, (clicksByPromoter.get(pid) ?? 0) + r._count._all);
  }

  const orderRows = await db.order.groupBy({
    by: ["promoterId"],
    where: { promoterId: { in: promoters.map((p) => p.id) }, hiddenFromStats: false },
    _count: { _all: true },
  });
  const ordersByPromoter = new Map<string, number>();
  for (const r of orderRows) if (r.promoterId) ordersByPromoter.set(r.promoterId, r._count._all);

  const revRows = await db.order.groupBy({
    by: ["promoterId"],
    where: { promoterId: { in: promoters.map((p) => p.id) }, paymentDetailsState: "PAID", hiddenFromStats: false },
    _sum: { totalCents: true },
  });
  const revByPromoter = new Map<string, number>();
  for (const r of revRows) if (r.promoterId) revByPromoter.set(r.promoterId, r._sum.totalCents ?? 0);

  const totalClicks = [...clicksByPromoter.values()].reduce((s, n) => s + n, 0);
  const totalOrders = [...ordersByPromoter.values()].reduce((s, n) => s + n, 0);
  const totalRev = [...revByPromoter.values()].reduce((s, n) => s + n, 0);

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Referrals</p>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Users className="size-6" /> Promoters
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Give each promoter their own tracking link. Every visitor, repeat visit, and order under
            that link is attributed to them — no mix-ups.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat icon={<MousePointerClick className="size-4" />} label="Total clicks" value={totalClicks.toLocaleString()} />
        <Stat icon={<ShoppingCart className="size-4" />} label="Attributed orders" value={totalOrders.toLocaleString()} />
        <Stat icon={<DollarSign className="size-4" />} label="Paid revenue" value={formatPrice(totalRev)} />
      </div>

      <PromoterCreateForm />

      {/* Mobile: card layout */}
      <div className="space-y-3 md:hidden">
        {promoters.map((p) => (
          <div
            key={p.id}
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
          >
            <div className="flex items-start justify-between gap-2">
              <Link
                href={`/admin/promoters/${p.id}`}
                className="min-w-0 truncate font-semibold hover:text-brand-torch"
              >
                {p.name}
              </Link>
              <span className="shrink-0 font-bold tabular-nums">
                {formatPrice(revByPromoter.get(p.id) ?? 0)}
              </span>
            </div>
            {p.email && <div className="mt-0.5 text-xs text-zinc-500">{p.email}</div>}
            <div className="mt-3 break-all font-mono text-xs text-zinc-600">/r/{p.slug}</div>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
              <span>
                <span className="font-bold tabular-nums">
                  {(clicksByPromoter.get(p.id) ?? 0).toLocaleString()}
                </span>{" "}
                <span className="text-zinc-500">clicks</span>
              </span>
              <span>
                <span className="font-bold tabular-nums">
                  {(ordersByPromoter.get(p.id) ?? 0).toLocaleString()}
                </span>{" "}
                <span className="text-zinc-500">orders</span>
              </span>
            </div>
          </div>
        ))}
        {promoters.length === 0 && (
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-sm text-zinc-500 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            No promoters yet. Create one above to generate their referral link.
          </div>
        )}
      </div>

      {/* Desktop: table */}
      <div className="hidden overflow-hidden rounded-2xl border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-[11px] font-bold uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Promoter</th>
              <th className="px-4 py-3">Link code</th>
              <th className="px-4 py-3 text-right">Clicks</th>
              <th className="px-4 py-3 text-right">Orders</th>
              <th className="px-4 py-3 text-right">Revenue</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {promoters.map((p) => (
              <tr key={p.id} className="hover:bg-muted/30">
                <td className="px-4 py-3">
                  <Link href={`/admin/promoters/${p.id}`} className="font-semibold hover:text-brand-torch">
                    {p.name}
                  </Link>
                  {p.email && <div className="text-xs text-muted-foreground">{p.email}</div>}
                </td>
                <td className="px-4 py-3">
                  <code className="rounded bg-muted px-1.5 py-0.5 text-xs">/r/{p.slug}</code>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{(clicksByPromoter.get(p.id) ?? 0).toLocaleString()}</td>
                <td className="px-4 py-3 text-right tabular-nums">{(ordersByPromoter.get(p.id) ?? 0).toLocaleString()}</td>
                <td className="px-4 py-3 text-right font-bold tabular-nums">{formatPrice(revByPromoter.get(p.id) ?? 0)}</td>
              </tr>
            ))}
            {promoters.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No promoters yet. Create one above to generate their referral link.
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
