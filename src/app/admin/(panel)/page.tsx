import Link from "next/link";
import Image from "next/image";
import { formatDistanceToNowStrict, startOfDay } from "date-fns";
import {
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight,
  Pencil,
  Plus,
} from "lucide-react";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { deltaPct, EXCLUDED_EMAILS, realVisitorWhere } from "@/lib/internal-traffic";
import { formatPrice } from "@/lib/utils";
import { getRecords } from "@/lib/records";
import { RecordsPanel } from "@/components/admin/records-panel";

export const dynamic = "force-dynamic";

// Paid = the owner confirmed it (manual rails) or the card rail settled.
// Pipeline (awaiting details / proof) never counts as revenue.
const isPaid = (o: { paymentDetailsState: string; paidAt: Date | null }) =>
  o.paymentDetailsState === "PAID" || o.paidAt !== null;

export default async function AdminOverview() {
  await requirePath("/admin");
  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;
  const start7 = new Date(now.getTime() - 7 * dayMs);
  const start14 = new Date(now.getTime() - 14 * dayMs);
  const startToday = startOfDay(now);
  // Visit counts skip bot-flagged sessions and the team's own traffic.
  const realViews = { visitor: realVisitorWhere() };
  // Team test orders never count.
  const realOrders = { email: { notIn: EXCLUDED_EMAILS } };
  const orderSel = { totalCents: true, paymentDetailsState: true, paidAt: true } as const;

  const [
    orders7,
    orders14,
    ordersToday,
    views7,
    views14,
    viewsToday,
    activeProducts,
    archivedCount,
    subscriberCount,
    postsCount,
    recentOrders,
    recentProducts,
    records,
  ] = await Promise.all([
    db.order.findMany({ where: { createdAt: { gte: start7 }, ...realOrders }, select: orderSel }),
    db.order.findMany({ where: { createdAt: { gte: start14, lt: start7 }, ...realOrders }, select: orderSel }),
    db.order.findMany({ where: { createdAt: { gte: startToday }, ...realOrders }, select: orderSel }),
    db.pageView.findMany({
      where: { createdAt: { gte: start7 }, ...realViews },
      select: { visitorId: true },
    }),
    db.pageView.findMany({
      where: { createdAt: { gte: start14, lt: start7 }, ...realViews },
      select: { visitorId: true },
    }),
    db.pageView.count({ where: { createdAt: { gte: startToday }, ...realViews } }),
    // In stock = live and on hand; sold out = live with nothing left.
    db.part.count({ where: { active: true, stock: { gt: 0 } } }),
    db.part.count({ where: { active: true, stock: { lte: 0 } } }),
    db.newsletterSubscriber.count({ where: { active: true } }),
    db.announcement.count({ where: { published: true } }),
    db.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 7,
      include: { items: { select: { id: true } } },
    }),
    db.part.findMany({
      where: { active: true },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        images: { take: 1, orderBy: { position: "asc" } },
        category: { select: { name: true } },
      },
    }),
    getRecords(),
  ]);

  const sumPaid = (rows: { totalCents: number; paymentDetailsState: string; paidAt: Date | null }[]) =>
    rows.filter(isPaid).reduce((s, o) => s + o.totalCents, 0);

  const revenue7 = sumPaid(orders7);
  const revenue14 = sumPaid(orders14);
  const revenueToday = sumPaid(ordersToday);
  const orderCount7 = orders7.length;
  const orderCount14 = orders14.length;
  const orderCountToday = ordersToday.length;
  const visitors7 = new Set(views7.map((v) => v.visitorId)).size;
  const visitors14 = new Set(views14.map((v) => v.visitorId)).size;
  const viewsTodayCount = viewsToday;
  const conv7 = visitors7 > 0 ? (orderCount7 / visitors7) * 100 : 0;
  const conv14 = visitors14 > 0 ? (orderCount14 / visitors14) * 100 : 0;

  const inventoryTotal = activeProducts + archivedCount;
  const inventoryActivePct = inventoryTotal === 0 ? 0 : (activeProducts / inventoryTotal) * 100;
  const archivedPct = inventoryTotal === 0 ? 0 : (archivedCount / inventoryTotal) * 100;

  return (
    <div className="space-y-6 p-4 sm:space-y-8 sm:p-6 lg:p-10">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-500">
            Overview
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
            Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/analytics"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 shadow-sm transition-all hover:border-zinc-300 hover:bg-zinc-50 hover:shadow"
          >
            View analytics
          </Link>
          <Link
            href="/admin/parts/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-zinc-800 hover:shadow-md"
          >
            <Plus className="size-4" /> New part
          </Link>
        </div>
      </header>

      {/* KPI cards */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Revenue"
          period="Past 7 days"
          value={formatPrice(revenue7)}
          delta={deltaPct(revenue7, revenue14)}
          subValue={`${formatPrice(revenueToday)} today`}
        />
        <KpiCard
          label="Orders"
          period="Past 7 days"
          value={orderCount7.toLocaleString()}
          delta={deltaPct(orderCount7, orderCount14)}
          subValue={`${orderCountToday} today`}
        />
        <KpiCard
          label="Visitors"
          period="Past 7 days"
          value={visitors7.toLocaleString()}
          delta={deltaPct(visitors7, visitors14)}
          subValue={`${viewsTodayCount.toLocaleString()} views today`}
        />
        <KpiCard
          label="Conversion"
          period="Past 7 days"
          value={`${conv7.toFixed(2)}%`}
          delta={deltaPct(conv7, conv14)}
          subValue={`${orderCount7} orders / ${visitors7} views`}
        />
      </section>

      {/* All-time records — each beaten record is replaced automatically */}
      <RecordsPanel r={records} />

      {/* Recent orders + Inventory */}
      <section className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader title="Recent orders" href="/admin/orders" linkLabel="View all" />

          {/* Mobile: order cards */}
          <div className="space-y-3 p-4 md:hidden">
            {recentOrders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-6 text-center text-sm text-zinc-400">
                No orders yet.
              </div>
            ) : (
              recentOrders.map((o) => (
                <Link
                  key={o.id}
                  href={`/admin/orders/${o.number}`}
                  className="block rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition-colors hover:border-zinc-300"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-semibold text-zinc-900">{orderCustomerName(o)}</p>
                    <StatusPill status={isPaid(o) && o.status === "PENDING" ? "PAID" : o.status} />
                  </div>
                  <p className="mt-0.5 truncate text-xs text-zinc-500">
                    {orderLocation(o)} ·{" "}
                    {formatDistanceToNowStrict(new Date(o.createdAt), { addSuffix: false })} ago
                  </p>
                  <div className="mt-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs text-zinc-600">{o.number}</p>
                      <p className="mt-0.5 text-xs text-zinc-400">{paymentLabel(o)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-bold tabular-nums text-zinc-900">{formatPrice(o.totalCents)}</p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {o.items.length} item{o.items.length === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>

          {/* Desktop: table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="text-left text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                <tr className="border-b">
                  <th className="px-6 py-3 font-bold">Customer</th>
                  <th className="px-6 py-3 font-bold">Order</th>
                  <th className="px-6 py-3 font-bold">Status</th>
                  <th className="px-6 py-3 text-right font-bold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-sm text-zinc-400">
                      No orders yet.
                    </td>
                  </tr>
                ) : (
                  recentOrders.map((o) => (
                    <tr key={o.id} className="transition-colors hover:bg-zinc-50/70">
                      <td className="px-6 py-4">
                        <Link
                          href={`/admin/orders/${o.number}`}
                          className="block font-semibold text-zinc-900 hover:text-brand-torch"
                        >
                          {orderCustomerName(o)}
                        </Link>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {orderLocation(o)} ·{" "}
                          {formatDistanceToNowStrict(new Date(o.createdAt), { addSuffix: false })} ago
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-mono text-xs font-semibold text-zinc-700">{o.number}</p>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {paymentLabel(o)}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <StatusPill status={isPaid(o) && o.status === "PENDING" ? "PAID" : o.status} />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <p className="font-bold tabular-nums text-zinc-900">
                          {formatPrice(o.totalCents)}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {o.items.length} item{o.items.length === 1 ? "" : "s"}
                        </p>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader title="Inventory" href="/admin/parts" linkLabel="Manage" />
          <div className="space-y-5 p-6">
            <div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-zinc-800">In stock</span>
                <span className="tabular-nums text-zinc-500">
                  {activeProducts} <span className="text-zinc-400">({Math.round(inventoryActivePct)}%)</span>
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                <div
                  className="h-full rounded-full bg-zinc-900 transition-all duration-500"
                  style={{ width: `${inventoryActivePct}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-zinc-800">Sold out</span>
                <span className="tabular-nums text-zinc-500">
                  {archivedCount} <span className="text-zinc-400">({Math.round(archivedPct)}%)</span>
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                <div
                  className="h-full rounded-full bg-rose-500 transition-all duration-500"
                  style={{ width: `${archivedPct}%` }}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 border-t pt-5">
              <MiniStat label="Total" value={inventoryTotal} />
              <MiniStat label="Subscribers" value={subscriberCount} />
              <MiniStat label="Posts" value={postsCount} />
            </div>
          </div>
        </Card>
      </section>

      {/* Recent parts */}
      <section>
        <Card>
          <CardHeader title="Recent parts" href="/admin/parts" linkLabel="View all" />
          <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4">
            {recentProducts.map((p) => {
              const img = p.images[0]?.url;
              const category = p.category?.name;
              const inStock = p.stock > 0;
              return (
                <Link
                  key={p.id}
                  href={`/admin/parts/${p.id}/edit`}
                  className="group flex items-center gap-3 rounded-xl border border-zinc-100 bg-white p-3 transition-all hover:-translate-y-0.5 hover:border-zinc-200 hover:shadow-md"
                >
                  <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-zinc-100">
                    {img && (
                      <Image
                        src={img}
                        alt={p.name}
                        fill
                        sizes="48px"
                        className="object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-zinc-900">{p.name}</p>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">{category ?? "—"}</p>
                  </div>
                  <span
                    className={
                      inStock
                        ? "inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700"
                        : "inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-700"
                    }
                  >
                    {inStock ? "In stock" : "Sold out"}
                  </span>
                  <Pencil className="size-3.5 shrink-0 text-zinc-300 transition-colors group-hover:text-brand-torch" />
                </Link>
              );
            })}
            {recentProducts.length === 0 && (
              <div className="col-span-full px-2 py-10 text-center text-sm text-zinc-400">
                No parts yet — create one to get started.
              </div>
            )}
          </div>
        </Card>
      </section>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────────────────────

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      {children}
    </div>
  );
}

function CardHeader({
  title,
  href,
  linkLabel,
}: {
  title: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-4">
      <h2 className="text-base font-bold text-zinc-900">{title}</h2>
      <Link
        href={href}
        className="group inline-flex items-center gap-0.5 text-xs font-semibold text-zinc-500 transition-colors hover:text-zinc-900"
      >
        {linkLabel}
        <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </div>
  );
}

function KpiCard({
  label,
  period,
  value,
  delta,
  subValue,
}: {
  label: string;
  period: string;
  value: string;
  delta: number;
  subValue: string;
}) {
  const up = delta >= 0;
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-zinc-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-all hover:-translate-y-0.5 hover:shadow-lg">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-semibold text-zinc-700">{label}</p>
          <p className="mt-0.5 text-xs text-zinc-400">{period}</p>
        </div>
        <span
          className={
            up
              ? "inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700"
              : "inline-flex items-center gap-0.5 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700"
          }
        >
          {up ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
          {Math.abs(delta).toFixed(0)}%
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums text-zinc-900">{value}</p>
      <p className="mt-1.5 text-xs text-zinc-400">{subValue}</p>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="text-center">
      <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-400">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-zinc-900">{value.toLocaleString()}</p>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    PAID: "bg-emerald-50 text-emerald-700",
    DELIVERED: "bg-emerald-50 text-emerald-700",
    SHIPPED: "bg-sky-50 text-sky-700",
    PROCESSING: "bg-sky-50 text-sky-700",
    AWAITING_PAYMENT: "bg-amber-50 text-amber-700",
    PENDING: "bg-amber-50 text-amber-700",
    CONFIRMED: "bg-emerald-50 text-emerald-700",
    CANCELLED: "bg-rose-50 text-rose-700",
    REFUNDED: "bg-rose-50 text-rose-700",
  };
  const labelMap: Record<string, string> = {
    PAID: "Confirmed",
    DELIVERED: "Delivered",
    SHIPPED: "Shipped",
    PROCESSING: "Processing",
    AWAITING_PAYMENT: "Pending",
    PENDING: "Pending",
    CONFIRMED: "Confirmed",
    CANCELLED: "Cancelled",
    REFUNDED: "Refunded",
  };
  const tone = map[status] ?? "bg-zinc-100 text-zinc-700";
  const label = labelMap[status] ?? status.toLowerCase();
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${tone}`}>
      {label}
    </span>
  );
}

type OrderRow = {
  email: string;
  shipFullName: string | null;
  shipCity: string | null;
  shipState: string | null;
};

function orderCustomerName(o: OrderRow): string {
  if (o.shipFullName?.trim()) return o.shipFullName.trim();
  const name = o.email.split("@")[0] ?? "Customer";
  return name
    .split(/[._-]/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(" ");
}

function orderLocation(o: OrderRow): string {
  if (o.shipCity && o.shipState) return `${o.shipCity}, ${o.shipState}`;
  return o.shipState ?? "—";
}

const RAIL_LABEL: Record<string, string> = {
  MANUAL_CASHAPP: "Cash App",
  MANUAL_APPLEPAY: "Apple Pay",
  MANUAL_ZELLE: "Zelle",
  MANUAL_CHIME: "Chime",
  MANUAL_BITCOIN: "Bitcoin",
  STRIPE_CARD: "Card",
};

function paymentLabel(o: { rail: string | null }): string {
  return o.rail ? (RAIL_LABEL[o.rail] ?? o.rail) : "—";
}
