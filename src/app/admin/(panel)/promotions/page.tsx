import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { formatPrice, cn } from "@/lib/utils";
import { SITE_URL } from "@/lib/constants";
import { PageHeader } from "@/components/admin/ui";
import { LocalDateTimeInput } from "@/components/admin/local-datetime-input";
import { LocalTime } from "@/components/admin/local-time";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CopyField } from "@/components/admin/copy-field";
import {
  createCouponAction,
  toggleCouponAction,
  deleteCouponAction,
  createPromoterAction,
  archivePromoterAction,
  createCampaignAction,
  archiveCampaignAction,
} from "./actions";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "coupons", label: "Coupons" },
  { key: "promoters", label: "Promoters" },
  { key: "campaigns", label: "Campaigns" },
] as const;

const inputCls = "h-10 rounded-md border border-input bg-background px-3 text-sm";

function campaignUrl(c: {
  destination: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string | null;
  utmContent: string | null;
  slug: string;
}): string {
  const base = SITE_URL.replace(/\/$/, "");
  const path = c.destination.startsWith("/") ? c.destination : `/${c.destination}`;
  const p = new URLSearchParams();
  p.set("utm_source", c.utmSource);
  p.set("utm_medium", c.utmMedium);
  p.set("utm_campaign", c.utmCampaign || c.slug);
  if (c.utmContent) p.set("utm_content", c.utmContent);
  return `${base}${path}?${p.toString()}`;
}

export default async function PromotionsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; error?: string; saved?: string }>;
}) {
  await requirePath("/admin/promotions");
  const { tab = "coupons", error, saved } = await searchParams;

  const [coupons, promoters, campaigns] = await Promise.all([
    db.coupon.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    db.promoter.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { campaigns: true, orders: true } } } }),
    db.campaign.findMany({ orderBy: { createdAt: "desc" }, include: { promoter: { select: { name: true } }, _count: { select: { clicks: true, orders: true } } } }),
  ]);

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader title="Promotions" subtitle="Discount codes, marketing partners and trackable UTM links." />

      {saved ? <p className="mb-4 rounded-xl bg-green-500/10 px-3 py-2 text-sm text-green-600">Saved.</p> : null}
      {error ? <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}

      <div className="mb-5 flex gap-2 border-b">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/promotions?tab=${t.key}`}
            className={cn(
              "border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              tab === t.key ? "border-accent text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {/* ── COUPONS ── */}
      {tab === "coupons" ? (
        <div className="space-y-5">
          <details className="rounded-2xl border bg-card shadow-sm" open={coupons.length === 0}>
            <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">+ New coupon</summary>
            <form action={createCouponAction} className="grid gap-3 border-t p-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">Code *</span>
                <input name="code" required placeholder="SUMMER10" className={cn(inputCls, "uppercase")} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">Type</span>
                <select name="type" defaultValue="PERCENT" className={inputCls}>
                  <option value="PERCENT">% off</option>
                  <option value="FIXED">$ off</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">Value (% or $)</span>
                <input name="value" inputMode="decimal" placeholder="10" className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">Min subtotal ($)</span>
                <input name="minSubtotal" inputMode="decimal" defaultValue="0" className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">Max redemptions</span>
                <input name="maxRedemptions" inputMode="numeric" placeholder="∞" className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">Starts</span>
                <LocalDateTimeInput name="startsAt" />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">Ends</span>
                <LocalDateTimeInput name="endsAt" />
              </label>
              <label className="flex flex-col gap-1 text-sm lg:col-span-1">
                <span className="text-muted-foreground">Applies to (optional)</span>
                <input name="appliesTo" placeholder="part/category slugs, comma-sep" className={inputCls} />
              </label>
              <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="isActive" defaultChecked className="h-4 w-4" /> Active
                </label>
                <Button type="submit" size="sm">Create coupon</Button>
                <span className="text-xs text-muted-foreground">Empty “applies to” = whole cart. Discount never exceeds the eligible subtotal.</span>
              </div>
            </form>
          </details>

          {coupons.length === 0 ? (
            <p className="rounded-2xl border bg-card shadow-sm p-6 text-sm text-muted-foreground">No coupons yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border bg-card shadow-sm">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Code</th>
                    <th className="px-4 py-2.5 font-medium">Discount</th>
                    <th className="px-4 py-2.5 font-medium">Min / Limit</th>
                    <th className="px-4 py-2.5 font-medium">Used</th>
                    <th className="px-4 py-2.5 font-medium">Window</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {coupons.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/30">
                      <td className="px-4 py-2.5 font-medium">{c.code}</td>
                      <td className="px-4 py-2.5">{c.type === "PERCENT" ? `${c.value}%` : formatPrice(c.value)}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {c.minSubtotalCents > 0 ? formatPrice(c.minSubtotalCents) : "—"}
                        {c.maxRedemptions != null ? ` · max ${c.maxRedemptions}` : ""}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums">{c.redemptionCount}</td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {c.startsAt ? <LocalTime iso={c.startsAt.toISOString()} style="date" /> : "—"} → {c.endsAt ? <LocalTime iso={c.endsAt.toISOString()} style="date" /> : "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        {c.isActive ? <Badge variant="success">Active</Badge> : <Badge variant="muted">Off</Badge>}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <form action={toggleCouponAction}>
                            <input type="hidden" name="id" value={c.id} />
                            <input type="hidden" name="isActive" value={(!c.isActive).toString()} />
                            <Button type="submit" variant="ghost" size="sm">{c.isActive ? "Disable" : "Enable"}</Button>
                          </form>
                          <form action={deleteCouponAction}>
                            <input type="hidden" name="id" value={c.id} />
                            <Button type="submit" variant="ghost" size="sm" className="text-destructive hover:text-destructive">Delete</Button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {/* ── PROMOTERS ── */}
      {tab === "promoters" ? (
        <div className="space-y-5">
          <details className="rounded-2xl border bg-card shadow-sm" open={promoters.length === 0}>
            <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">+ New promoter</summary>
            <form action={createPromoterAction} className="grid gap-3 border-t p-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">Name *</span>
                <input name="name" required className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">Email (optional)</span>
                <input name="email" type="email" className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                <span className="text-muted-foreground">Notes</span>
                <textarea name="notes" rows={2} className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
              </label>
              <div className="sm:col-span-2"><Button type="submit" size="sm">Add promoter</Button></div>
            </form>
          </details>

          {promoters.length === 0 ? (
            <p className="rounded-2xl border bg-card shadow-sm p-6 text-sm text-muted-foreground">No promoters yet.</p>
          ) : (
            <ul className="space-y-2">
              {promoters.map((p) => (
                <li key={p.id} className="flex items-center justify-between rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
                  <div>
                    <div className="flex items-center gap-2 font-medium">
                      {p.name} {p.archived ? <Badge variant="muted">Archived</Badge> : null}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {p.email ?? "no email"} · {p._count.campaigns} campaign{p._count.campaigns === 1 ? "" : "s"} · {p._count.orders} order{p._count.orders === 1 ? "" : "s"}
                    </div>
                  </div>
                  <form action={archivePromoterAction}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="archived" value={(!p.archived).toString()} />
                    <Button type="submit" variant="ghost" size="sm">{p.archived ? "Unarchive" : "Archive"}</Button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {/* ── CAMPAIGNS ── */}
      {tab === "campaigns" ? (
        <div className="space-y-5">
          <details className="rounded-2xl border bg-card shadow-sm" open={campaigns.length === 0}>
            <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">+ New UTM campaign link</summary>
            <form action={createCampaignAction} className="grid gap-3 border-t p-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">Name *</span>
                <input name="name" required className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">Destination path</span>
                <input name="destination" defaultValue="/" placeholder="/parts/brakes" className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">Promoter (optional)</span>
                <select name="promoterId" defaultValue="" className={inputCls}>
                  <option value="">— none —</option>
                  {promoters.filter((p) => !p.archived).map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">utm_source</span>
                <input name="utmSource" placeholder="instagram" className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">utm_medium</span>
                <input name="utmMedium" placeholder="social" className={inputCls} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">utm_content (optional)</span>
                <input name="utmContent" className={inputCls} />
              </label>
              <div className="lg:col-span-3"><Button type="submit" size="sm">Create link</Button></div>
            </form>
          </details>

          {campaigns.length === 0 ? (
            <p className="rounded-2xl border bg-card shadow-sm p-6 text-sm text-muted-foreground">No campaigns yet.</p>
          ) : (
            <ul className="space-y-3">
              {campaigns.map((c) => (
                <li key={c.id} className="rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-medium">
                      {c.name} {c.archived ? <Badge variant="muted">Archived</Badge> : null}
                      {c.promoter ? <span className="text-xs text-muted-foreground">· {c.promoter.name}</span> : null}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-muted-foreground">{c._count.clicks} clicks · {c._count.orders} orders</span>
                      <form action={archiveCampaignAction}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="archived" value={(!c.archived).toString()} />
                        <Button type="submit" variant="ghost" size="sm">{c.archived ? "Unarchive" : "Archive"}</Button>
                      </form>
                    </div>
                  </div>
                  <CopyField value={campaignUrl(c)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
