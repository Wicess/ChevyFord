import Image from "next/image";
import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";
import {
  ChevronDown,
  Compass,
  Globe,
  Mail,
  MapPin,
  Send,
  Sparkles,
  StickyNote,
  User,
} from "lucide-react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePath } from "@/lib/admin-guard";
import { INTERNAL_COUNTRIES } from "@/lib/internal-traffic";
import { formatPrice } from "@/lib/utils";
import { countryName } from "@/lib/country-names";
import { OrderStatusButtons } from "@/components/admin/order-status-buttons";
import { OrdersSearchBar } from "@/components/admin/orders-search-bar";
import type { StatusTabKey } from "@/lib/order-buckets";
import { STATUS_TABS, bucketOrders, isStatusTab } from "@/lib/order-buckets";
import { RecoveryEmailsButton } from "@/components/admin/recovery-emails-button";
import { AutoRefresh } from "@/components/admin/auto-refresh";

export const dynamic = "force-dynamic";

const SOURCE_CHIPS = [
  { key: "all", label: "All" },
  { key: "newsletter", label: "Newsletter" },
  { key: "tracked", label: "Tracked" },
  { key: "social", label: "Social" },
  { key: "search", label: "Search" },
  { key: "ai", label: "AI" },
  { key: "direct", label: "Direct" },
] as const;

type SourceKey = (typeof SOURCE_CHIPS)[number]["key"];

function isSourceChip(v: string | undefined): v is SourceKey {
  return SOURCE_CHIPS.some((c) => c.key === v);
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; source?: string; q?: string }>;
}) {
  await requirePath("/admin/orders");
  const sp = await searchParams;
  const tab: StatusTabKey = isStatusTab(sp.tab) ? sp.tab : "all";
  const source: SourceKey = isSourceChip(sp.source) ? sp.source : "all";
  const q = sp.q?.trim() ?? "";

  // Build status & source filters. hiddenFromStats:false drops orders the admin
  // "deleted" (soft-cancelled) from the list AND from every count/total below,
  // so a removed order behaves like a delete here while still showing the
  // customer why it was cancelled in their own account.
  const tabDef = STATUS_TABS.find((t) => t.key === tab)!;
  const where: Prisma.OrderWhereInput = { hiddenFromStats: false };
  if (tabDef.statuses) {
    where.status = { in: tabDef.statuses as Prisma.OrderWhereInput["status"] as never };
  }
  switch (source) {
    case "newsletter":
      where.OR = [{ channel: "email" }, { utmSource: "newsletter" }];
      break;
    case "tracked":
      where.campaignId = { not: null };
      break;
    case "social":
      where.channel = "social";
      break;
    case "search":
      where.channel = "organic";
      break;
    case "ai":
      where.channel = "ai";
      break;
    case "direct":
      where.OR = [{ channel: "direct" }, { channel: null }];
      break;
  }
  if (q) {
    where.AND = [
      {
        OR: [
          { number: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { shipFullName: { contains: q, mode: "insensitive" } },
          { shipCity: { contains: q, mode: "insensitive" } },
          { shipState: { contains: q, mode: "insensitive" } },
          { phone: { contains: q } },
          { notes: { contains: q, mode: "insensitive" } },
        ],
      },
    ];
  }

  // Counts for status tabs (use the same source/q filter, but ignore status)
  const baseFilter = stripStatus(where);
  const [statusRows, collected, orders, trackedCount, deleted] = await Promise.all([
    // ONE grouped query is the whole point: every count and every money figure
    // is derived from these same rows, so a bucket's orders and its value can
    // no longer be computed from different filters and disagree. Previously the
    // Confirmed COUNT read `status: PAID` while Confirmed WORTH read
    // `paymentStatus: PAID` — two different columns — which is why 10 confirmed
    // orders sat next to $292.50.
    db.order.groupBy({
      by: ["status"],
      where: baseFilter,
      _count: { _all: true },
      _sum: { totalCents: true },
    }),
    // Money actually banked. A different axis from order status entirely —
    // `paymentStatus` is only set by the mark-paid flow — so it gets its own
    // card instead of being mixed into the status breakdown.
    db.order.aggregate({
      where: { ...baseFilter, OR: [{ paymentDetailsState: "PAID" }, { paidAt: { not: null } }] },
      _count: { _all: true },
      _sum: { totalCents: true },
    }),
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 60,
      include: {
        items: {
          orderBy: { priceCents: "desc" },
          include: {
            part: {
              select: {
                category: { select: { name: true } },
                images: { take: 1, orderBy: { position: "asc" }, select: { url: true } },
              },
            },
          },
        },
      },
    }),
    db.order.count({ where: { campaignId: { not: null } } }),
    // All-time deleted (soft-cancelled) orders, the team's own test orders
    // (Cameroon) excluded. Kept out of every bucket above by hiddenFromStats.
    db.order
      .aggregate({
        where: {
          hiddenFromStats: true,
          OR: [{ ipCountry: null }, { ipCountry: { notIn: [...INTERNAL_COUNTRIES] } }],
        },
        _count: { _all: true },
        _sum: { totalCents: true },
      })
      .then((r) => ({ count: r._count._all, cents: r._sum.totalCents ?? 0 })),
  ]);

  // Same folding the test asserts against — see lib/order-buckets.
  const { stats, other } = bucketOrders(
    statusRows.map((r) => ({
      status: String(r.status),
      count: r._count._all,
      cents: r._sum.totalCents ?? 0,
    })),
  );

  const collectedCount = collected._count._all;
  const collectedCents = collected._sum.totalCents ?? 0;
  const deletedCount = deleted.count;
  const deletedCents = deleted.cents;

  return (
    <div className="space-y-5 p-4 sm:p-6 lg:p-8">
      {/* force-dynamic only re-renders on the SERVER; the client keeps its own
          RSC cache, so these figures could sit stale until a hard reload. This
          keeps them current on their own. */}
      <AutoRefresh intervalSeconds={30} />

      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Orders</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Manage customer orders and update their status
          </p>
        </div>
        {/* Nudge UNPAID orders to complete payment (dry-run preview + real send) */}
        <RecoveryEmailsButton />
      </header>

      {/* Status tabs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {STATUS_TABS.map((t) => {
          const active = tab === t.key;
          return (
            <Link
              key={t.key}
              href={buildHref({ tab: t.key, source, q })}
              className={
                active
                  ? "min-w-0 rounded-2xl bg-zinc-950 px-3.5 py-3 text-white shadow-md ring-1 ring-zinc-900 transition-all sm:px-5 sm:py-4"
                  : "min-w-0 rounded-2xl border border-zinc-200 bg-white px-3.5 py-3 text-zinc-900 shadow-sm transition-all hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow sm:px-5 sm:py-4"
              }
            >
              <p className="text-2xl font-bold tabular-nums sm:text-3xl">
                {stats[t.key].count.toLocaleString()}
              </p>
              <p
                className={
                  active
                    ? "mt-0.5 text-xs font-semibold text-zinc-300"
                    : "mt-0.5 text-xs font-semibold text-zinc-500"
                }
              >
                {t.label}
              </p>
              {/* The money belongs to its bucket, so every card carries its own
                  value and the row visibly adds up. Small on purpose: a money
                  string is far longer than a count, and at the count's size it
                  simply ran out of card on a phone. */}
              <p
                className={
                  active
                    ? "mt-1.5 truncate text-[11px] font-semibold tabular-nums text-zinc-300 sm:text-xs"
                    : "mt-1.5 truncate text-[11px] font-semibold tabular-nums text-zinc-500 sm:text-xs"
                }
              >
                {formatPrice(stats[t.key].cents)}
              </p>
            </Link>
          );
        })}

        {/* Deleted — all orders removed all-time: hard-deleted ones recovered
            from the customer ledger + current soft-deletes, Cameroon team
            excluded. A counter, not a filter — the hard-deleted rows no longer
            exist to open. */}
        <div className="min-w-0 rounded-2xl border border-zinc-200 bg-white px-3.5 py-3 shadow-sm sm:px-5 sm:py-4">
          <p className="text-2xl font-bold tabular-nums text-zinc-900 sm:text-3xl">
            {deletedCount.toLocaleString()}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-zinc-500">Deleted</p>
          <p className="mt-1.5 truncate text-[11px] font-semibold tabular-nums text-zinc-500 sm:text-xs">
            {formatPrice(deletedCents)}
          </p>
        </div>

        {other.count > 0 && (
          <div className="min-w-0 rounded-2xl border border-zinc-200 bg-white px-3.5 py-3 shadow-sm sm:px-5 sm:py-4">
            <p className="text-2xl font-bold tabular-nums text-zinc-900 sm:text-3xl">
              {other.count.toLocaleString()}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-zinc-500">Other</p>
            <p className="mt-1.5 truncate text-[11px] font-semibold tabular-nums text-zinc-500 sm:text-xs">
              {formatPrice(other.cents)}
            </p>
          </div>
        )}

        {/* Money actually received, which is NOT the same as an order being
            confirmed — only the mark-paid flow sets paymentStatus. Kept apart
            from the status buckets above so it never distorts their sum. */}
        <div className="min-w-0 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 shadow-sm sm:px-5 sm:py-4">
          <p className="text-2xl font-bold tabular-nums text-emerald-700 sm:text-3xl">
            {collectedCount.toLocaleString()}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-emerald-600">Paid in full</p>
          <p className="mt-1.5 truncate text-[11px] font-semibold tabular-nums text-emerald-700 sm:text-xs">
            {formatPrice(collectedCents)}
          </p>
        </div>
      </div>

      {/* Source chip row */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400">
          Source
        </span>
        {SOURCE_CHIPS.map((c) => {
          const active = source === c.key;
          const showCount = c.key === "tracked" && trackedCount > 0;
          return (
            <Link
              key={c.key}
              href={buildHref({ tab, source: c.key, q })}
              className={
                active
                  ? "rounded-full bg-zinc-950 px-3 py-1 text-xs font-semibold text-white"
                  : "rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-semibold text-zinc-600 transition-colors hover:border-zinc-300 hover:text-zinc-900"
              }
            >
              {c.label}
              {showCount && (
                <span className={active ? "ml-1 text-zinc-400" : "ml-1 text-zinc-400"}>
                  · {trackedCount}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      {/* Search */}
      <OrdersSearchBar initial={q} />

      {/* Orders list */}
      <div className="space-y-2.5">
        {orders.length === 0 && (
          <div className="rounded-2xl border border-dashed border-zinc-200 bg-white py-16 text-center text-sm text-zinc-400">
            No orders match this filter.
          </div>
        )}
        {orders.map((o) => (
          <OrderCard key={o.id} order={o} />
        ))}
      </div>
    </div>
  );
}

function stripStatus(w: Prisma.OrderWhereInput): Prisma.OrderWhereInput {
  const { status, ...rest } = w;
  void status;
  return rest;
}

function buildHref(input: { tab: string; source: string; q: string }): string {
  const p = new URLSearchParams();
  if (input.tab && input.tab !== "all") p.set("tab", input.tab);
  if (input.source && input.source !== "all") p.set("source", input.source);
  if (input.q) p.set("q", input.q);
  const qs = p.toString();
  return qs ? `/admin/orders?${qs}` : "/admin/orders";
}

// ────────────────────────────────────────────────────────────────────────────
// Order card (expandable)
// ────────────────────────────────────────────────────────────────────────────

type OrderWithRel = Prisma.OrderGetPayload<{
  include: {
    items: {
      include: {
        part: {
          select: {
            category: { select: { name: true } };
            images: { select: { url: true } };
          };
        };
      };
    };
  };
}>;

function OrderCard({ order }: { order: OrderWithRel }) {
  const isFastOrder = /fast checkout/i.test(order.notes ?? "");
  const dotColor = statusDot(order.status);
  const ago = formatDistanceToNowStrict(new Date(order.createdAt));
  const name = customerName(order);
  const location = formatLocation(order);
  const payment = paymentLabel(order);

  return (
    <details className="group overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-shadow open:shadow-md hover:shadow-sm [&[open]_.chev]:rotate-180">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4">
        <span className={`size-2.5 shrink-0 rounded-full ${dotColor}`} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="truncate font-semibold text-zinc-900">{name}</p>
            <p className="font-mono text-xs text-zinc-400">{order.number}</p>
            {isFastOrder && (
              <span className="inline-flex items-center gap-1 rounded-full bg-cyan-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-700">
                <Send className="size-3" /> Fast Order
              </span>
            )}
          </div>
          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-zinc-500">
            <Globe className="size-3" /> {location}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="text-right">
            <p className="font-bold tabular-nums text-zinc-900">{formatPrice(order.totalCents)}</p>
            <p className="text-xs text-zinc-400">
              {order.items.length} item{order.items.length === 1 ? "" : "s"}
            </p>
          </div>
          <StatusPill status={order.status} />
          <PaymentChip label={payment} />
          <span className="hidden text-xs text-zinc-400 sm:inline">{ago}</span>
          <ChevronDown className="chev size-4 shrink-0 text-zinc-400 transition-transform duration-200" />
        </div>
      </summary>

      <ExpandedDetails order={order} />
    </details>
  );
}

function ExpandedDetails({ order }: { order: OrderWithRel }) {
  // Ship-to snapshot lives on the order row in this store.
  const a = order.shipLine1
    ? {
        name: order.shipFullName,
        line1: order.shipLine1,
        line2: order.shipLine2,
        city: order.shipCity,
        state: order.shipState,
        postalCode: order.shipPostal,
        country: order.shipCountry,
      }
    : null;
  const ipDisplay = order.ipAddress ?? "—";
  const dateDisplay = new Date(order.createdAt).toLocaleDateString("en-GB");
  const timeDisplay = new Date(order.createdAt).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return (
    <div className="border-t border-zinc-100 bg-zinc-50/40 px-5 py-5 sm:px-6">
      {/* Open the full order — post payment details, view proof, mark paid */}
      <Link
        href={`/admin/orders/${order.number}`}
        className="mb-4 flex items-center justify-center gap-2 rounded-xl bg-brand-carbon px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-torch"
      >
        Open order — post payment / view proof →
      </Link>

      {/* Info tiles */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <InfoTile icon={<User className="size-3.5" />} title="Contact">
          <p className="truncate text-sm font-semibold text-zinc-900">{order.email}</p>
          {order.phone && <p className="mt-0.5 text-xs text-zinc-500">{order.phone}</p>}
        </InfoTile>
        <InfoTile icon={<Globe className="size-3.5" />} title="IP Location">
          {/* Buyer's *actual* geolocation from the IP they checked out on,
              independent of the shipping address they typed in. Sourced
              from Vercel edge headers at order time. */}
          <p className="text-sm font-semibold text-zinc-900">
            {[order.ipCity, order.ipRegion].filter(Boolean).join(", ") || "—"}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            {[countryFull(order.ipCountry), order.ipPostalCode].filter(Boolean).join(" · ") || "—"}
          </p>
          {order.ipLatitude && order.ipLongitude && (
            <a
              href={`https://www.google.com/maps?q=${order.ipLatitude},${order.ipLongitude}`}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-brand-torch hover:underline"
            >
              View on map ↗
            </a>
          )}
          {order.ipAddress && (
            <p className="mt-0.5 text-[10px] tabular-nums text-zinc-400">{ipDisplay}</p>
          )}
        </InfoTile>
        <InfoTile icon={<Mail className="size-3.5" />} title="Payment">
          <p className="text-sm font-semibold capitalize text-zinc-900">
            {paymentLabel(order) ?? "—"}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">via email</p>
        </InfoTile>
        <InfoTile icon={<Sparkles className="size-3.5" />} title="Date">
          <p className="text-sm font-semibold tabular-nums text-zinc-900">{dateDisplay}</p>
          <p className="mt-0.5 text-xs tabular-nums text-zinc-500">{timeDisplay}</p>
        </InfoTile>
      </div>

      {/* Ship-To callout — what the buyer typed into the shipping form.
          Shown separately from the IP Location tile above so the admin
          can spot a mismatch (which is a fraud signal). */}
      {a && (
        <div className="mt-3 flex items-start gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3">
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-emerald-50 text-emerald-700">
            <MapPin className="size-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500">
              Ship to <span className="text-zinc-400">(buyer-entered)</span>
            </p>
            <p className="mt-0.5 text-sm font-semibold text-zinc-900">
              {a.name || "—"}
            </p>
            <p className="text-xs text-zinc-600">
              {a.line1}
              {a.line2 && <>, {a.line2}</>}
              <br />
              {[a.city, a.state, a.postalCode].filter(Boolean).join(", ")}
              {a.country && <> · {countryFull(a.country)}</>}
            </p>
            {(order.ipCity || order.ipCountry) &&
              (a.country !== order.ipCountry ||
                (a.city &&
                  order.ipCity &&
                  a.city.toLowerCase() !== order.ipCity.toLowerCase())) && (
                <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  ⚠ Ship-to differs from IP location
                </p>
              )}
          </div>
        </div>
      )}

      {/* Order source banner */}
      <SourceBanner order={order} />

      {/* Line items */}
      <ul className="mt-5 divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-100 bg-white">
        {order.items.map((it) => {
          const cat = it.part?.category?.name;
          const img = it.imageUrl ?? it.part?.images[0]?.url ?? null;
          return (
            <li key={it.id} className="flex items-center gap-3 px-4 py-3">
              <div className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-zinc-100">
                {img && (
                  <Image
                    src={img}
                    alt={it.name}
                    fill
                    sizes="40px"
                    className="object-cover"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-zinc-900">{it.name}</p>
                {cat && (
                  <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-400">
                    {cat}
                  </p>
                )}
              </div>
              <span className="text-xs text-zinc-500">{it.quantity}x</span>
              <span className="w-20 text-right font-bold tabular-nums text-zinc-900">
                {formatPrice(it.priceCents * it.quantity)}
              </span>
            </li>
          );
        })}
        <li className="flex items-center justify-between bg-zinc-50/70 px-4 py-3 text-sm">
          <span className="text-zinc-500">
            {order.items.length} item{order.items.length === 1 ? "" : "s"} total
          </span>
          <span className="text-base font-bold tabular-nums text-zinc-900">
            {formatPrice(order.totalCents)}
          </span>
        </li>
      </ul>

      {order.notes && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm">
          <StickyNote className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <p className="whitespace-pre-wrap text-amber-900">{order.notes}</p>
        </div>
      )}

      <div className="mt-5">
        <OrderStatusButtons orderId={order.number} currentStatus={order.status} />
      </div>
    </div>
  );
}

function SourceBanner({ order }: { order: OrderWithRel }) {
  const hasSource =
    order.campaignSnapshotName || order.utmSource || order.refererDomain || order.entryPage;
  if (!hasSource) return null;

  const isTracked = Boolean(order.campaignId);
  const headlineKind = isTracked ? "Tracked link" : "Organic";
  const headlineName = order.campaignSnapshotName
    ? `${order.campaignSnapshotName} (UTM: ${order.utmSource ?? "—"}/${order.utmMedium ?? "—"})`
    : order.refererDomain
      ? `Referred from ${order.refererDomain}`
      : "Direct visit";
  const description = buildSourceDescription(order);
  const timeOnSite = formatTimeOnSite(order.timeOnSiteSeconds);

  return (
    <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-emerald-600 ring-1 ring-emerald-200">
          <Compass className="size-4" />
        </span>
        {/* min-w-0 lets this column shrink below the intrinsic width of long
            unbreakable values (entry-page paths) so mobile doesn't overflow. */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-zinc-900">Order source</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              {headlineKind}
            </span>
            <span className="min-w-0 break-words text-sm font-semibold text-zinc-700">
              {headlineName}
            </span>
          </div>
          <p className="mt-1 break-words text-xs text-zinc-600">{description}</p>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
            <SourceMetric label="Landed on" value={order.entryPage ?? "—"} mono />
            <SourceMetric label="Time on site" value={timeOnSite} />
            <SourceMetric label="Pages viewed" value={order.pageViewCount.toLocaleString()} />
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {order.utmSource && <Tag>utm_source={order.utmSource}</Tag>}
            {order.utmMedium && <Tag>utm_medium={order.utmMedium}</Tag>}
            {order.utmCampaign && <Tag>utm_campaign={order.utmCampaign}</Tag>}
            {order.utmContent && <Tag>utm_content={order.utmContent}</Tag>}
            {order.utmTerm && <Tag>utm_term={order.utmTerm}</Tag>}
            {isTracked && (
              <Tag>/r/{order.campaignSnapshotName?.toLowerCase().replace(/\s+/g, "-")}</Tag>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SourceMetric({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0 rounded-lg bg-white px-3 py-2 ring-1 ring-emerald-100">
      <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-400">{label}</p>
      <p
        className={
          mono
            ? "mt-0.5 truncate font-mono text-xs text-zinc-800"
            : "mt-0.5 truncate text-sm font-semibold text-zinc-900"
        }
      >
        {value}
      </p>
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex max-w-full items-center break-all rounded-md bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-600 ring-1 ring-zinc-200">
      {children}
    </span>
  );
}

function InfoTile({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-zinc-100 bg-white p-3.5">
      <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400">
        {icon}
        {title}
      </p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Pills + helpers
// ────────────────────────────────────────────────────────────────────────────

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    CONFIRMED: "bg-rose-50 text-brand-torch border-rose-200",
    DELIVERED: "bg-emerald-50 text-emerald-700 border-emerald-200",
    SHIPPED: "bg-indigo-50 text-indigo-700 border-indigo-200",
    PROCESSING: "bg-sky-50 text-sky-700 border-sky-200",
    PENDING: "bg-amber-50 text-amber-700 border-amber-200",
    CANCELLED: "bg-zinc-100 text-zinc-600 border-zinc-200",
    REFUNDED: "bg-rose-50 text-rose-700 border-rose-200",
  };
  const label = status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ");
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        map[status] ?? "border-zinc-200 bg-zinc-100 text-zinc-700"
      }`}
    >
      {label}
    </span>
  );
}

function PaymentChip({ label }: { label: string | null }) {
  if (!label) return null;
  return (
    <span className="hidden rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 sm:inline-flex">
      {label}
    </span>
  );
}

function statusDot(status: string): string {
  switch (status) {
    case "CONFIRMED":
      return "bg-brand-torch";
    case "DELIVERED":
      return "bg-emerald-500";
    case "SHIPPED":
      return "bg-indigo-500";
    case "PROCESSING":
      return "bg-sky-500";
    case "CANCELLED":
    case "REFUNDED":
      return "bg-rose-500";
    default:
      return "bg-amber-500";
  }
}

function customerName(o: { email: string; shipFullName: string | null }): string {
  if (o.shipFullName?.trim()) return o.shipFullName.trim();
  const handle = o.email.split("@")[0] ?? "Customer";
  return handle
    .split(/[._-]/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(" ");
}

function formatLocation(o: { shipCity: string | null; shipState: string | null; shipCountry: string | null }): string {
  const parts = [o.shipCity, o.shipState, countryFull(o.shipCountry)].filter(Boolean);
  return parts.length ? parts.join(", ") : "—";
}

// Local countryFull alias points at the central countryName helper so
// existing callers (formatLocation + the IP Location tile) keep working
// without churn.
function countryFull(code: string | null): string {
  return code ? countryName(code) : "";
}

const RAIL_LABEL: Record<string, string> = {
  MANUAL_CASHAPP: "Cash App",
  MANUAL_APPLEPAY: "Apple Pay",
  MANUAL_ZELLE: "Zelle",
  MANUAL_CHIME: "Chime",
  MANUAL_BITCOIN: "Bitcoin",
  STRIPE_CARD: "Card",
};

function paymentLabel(o: { rail: string | null; paymentDetailsState: string }): string | null {
  if (o.rail) return RAIL_LABEL[o.rail] ?? o.rail;
  return o.paymentDetailsState === "PAID" ? "Confirmed" : "Pending";
}

function buildSourceDescription(o: OrderWithRel): string {
  const parts: string[] = [];
  if (o.campaignSnapshotName) {
    parts.push(`This order came from your "${o.campaignSnapshotName}" promoter`);
    if (o.utmSource) parts.push(`(UTM source=${o.utmSource}, medium=${o.utmMedium ?? "—"})`);
  } else if (o.refererDomain) {
    parts.push(`This order came from ${o.refererDomain}`);
  } else {
    parts.push(`This order came in via direct traffic`);
  }
  const tour: string[] = [];
  if (o.entryPage) tour.push(`The visitor landed on ${o.entryPage}`);
  if (o.timeOnSiteSeconds) tour.push(`browsed for ${formatTimeOnSite(o.timeOnSiteSeconds)}`);
  if (o.pageViewCount) tour.push(`across ${o.pageViewCount} page views`);
  if (tour.length) parts.push(`. ${tour.join(", ")}, then ordered.`);
  return parts.join(" ");
}

function formatTimeOnSite(sec: number | null): string {
  if (!sec) return "—";
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m < 60) return `${m}m ${s}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}
