import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { Archive, Megaphone, MousePointerClick, Plus, ShoppingCart, User } from "lucide-react";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { ShareLinkCopy } from "@/components/admin/share-link-copy";
import { SITE_URL } from "@/lib/constants";

export const dynamic = "force-dynamic";

function publicUrl(slug: string): string {
  return `${SITE_URL}/r/${slug}`;
}

export default async function AdminCampaignsPage() {
  await requirePath("/admin/campaigns");
  const campaigns = await db.campaign.findMany({
    orderBy: [{ archived: "asc" }, { createdAt: "desc" }],
    include: {
      promoter: { select: { id: true, name: true } },
      _count: { select: { clicks: true, orders: true } },
    },
  });

  const totalClicks = campaigns.reduce((s, c) => s + c._count.clicks, 0);
  const totalOrders = campaigns.reduce((s, c) => s + c._count.orders, 0);
  const activeCount = campaigns.filter((c) => !c.archived).length;

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Campaigns</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            UTM-tagged short links. Share <code className="rounded bg-muted px-1.5 py-0.5 text-[11px]">/r/&lt;slug&gt;</code> and we&apos;ll
            track clicks, attribute orders, and append UTMs automatically.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/campaigns/new">
            <Plus className="size-4" /> New campaign
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat icon={<Megaphone className="size-4" />} label="Active campaigns" value={activeCount} />
        <Stat icon={<MousePointerClick className="size-4" />} label="Total clicks" value={totalClicks} />
        <Stat icon={<ShoppingCart className="size-4" />} label="Attributed orders" value={totalOrders} />
      </div>

      {/* Mobile: card layout */}
      <div className="space-y-3 md:hidden">
        {campaigns.map((c) => {
          const url = publicUrl(c.slug);
          const cvr = c._count.clicks > 0 ? (c._count.orders / c._count.clicks) * 100 : null;
          return (
            <div
              key={c.id}
              className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
            >
              <div className="flex items-start justify-between gap-2">
                <Link
                  href={`/admin/campaigns/${c.id}`}
                  className="min-w-0 truncate font-semibold hover:text-brand-torch"
                >
                  {c.name}
                </Link>
                {c.archived && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500 ring-1 ring-zinc-200">
                    <Archive className="size-3" /> Archived
                  </span>
                )}
              </div>
              <div className="mt-1 text-xs text-zinc-500">
                {c.promoter ? (
                  <span className="inline-flex items-center gap-1">
                    <User className="size-3" />
                    {c.promoter.name}
                  </span>
                ) : (
                  "No promoter"
                )}
                {" · "}
                <span className="font-mono">{c.utmSource}</span>
                {" / "}
                <span className="font-mono">{c.utmMedium}</span>
              </div>
              <div className="mt-3 break-all font-mono text-xs text-zinc-600">/r/{c.slug}</div>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                <span>
                  <span className="font-bold tabular-nums">{c._count.clicks}</span>{" "}
                  <span className="text-zinc-500">clicks</span>
                </span>
                <span>
                  <span className="font-bold tabular-nums">{c._count.orders}</span>{" "}
                  <span className="text-zinc-500">orders</span>
                </span>
                {cvr !== null && (
                  <span className="text-zinc-500">{cvr.toFixed(1)}% CVR</span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <ShareLinkCopy url={url} compact />
              </div>
            </div>
          );
        })}
        {campaigns.length === 0 && (
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center text-sm text-zinc-500 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            No campaigns yet — create your first tracked link to start attributing traffic.
          </div>
        )}
      </div>

      {/* Desktop: table */}
      <div className="hidden overflow-hidden rounded-2xl border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-[11px] font-bold uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Share link</th>
              <th className="px-4 py-3">Promoter</th>
              <th className="px-4 py-3">UTM source/medium</th>
              <th className="px-4 py-3 text-center">Clicks</th>
              <th className="px-4 py-3 text-center">Orders</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {campaigns.map((c) => {
              const url = publicUrl(c.slug);
              const cvr = c._count.clicks > 0 ? (c._count.orders / c._count.clicks) * 100 : null;
              return (
                <tr key={c.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/campaigns/${c.id}`}
                      className="inline-flex items-center gap-2 font-semibold hover:text-brand-torch"
                    >
                      {c.name}
                      {c.archived && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                          <Archive className="size-3" /> Archived
                        </span>
                      )}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <code className="max-w-[220px] truncate rounded bg-muted px-1.5 py-0.5 text-xs" title={url}>
                        /r/{c.slug}
                      </code>
                      <ShareLinkCopy url={url} compact />
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {c.promoter ? (
                      <span className="inline-flex items-center gap-1">
                        <User className="size-3" />
                        {c.promoter.name}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    <span className="font-mono">{c.utmSource}</span> ·{" "}
                    <span className="font-mono">{c.utmMedium}</span>
                  </td>
                  <td className="px-4 py-3 text-center font-bold tabular-nums">{c._count.clicks}</td>
                  <td className="px-4 py-3 text-center">
                    <div className="font-bold tabular-nums">{c._count.orders}</div>
                    {cvr !== null && (
                      <div className="text-[10px] text-muted-foreground">{cvr.toFixed(1)}% CVR</div>
                    )}
                  </td>
                </tr>
              );
            })}
            {campaigns.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-muted-foreground">
                  No campaigns yet — create your first tracked link to start attributing traffic.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{value.toLocaleString()}</div>
    </div>
  );
}
