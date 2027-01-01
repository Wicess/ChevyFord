import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";
import {
  Activity,
  CheckCircle2,
  Globe,
  Minus,
  Package,
  Plus,
  RefreshCcw,
  ShoppingBag,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import { countryName } from "@/lib/country-names";

export const dynamic = "force-dynamic";

type FilterKey =
  | "all"
  | "ADD"
  | "REMOVE"
  | "QTY_CHANGE"
  | "CLEAR"
  | "CHECKOUT_STARTED"
  | "CHECKOUT_ABANDONED"
  | "CHECKOUT_COMPLETED";

const TABS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All events" },
  { key: "ADD", label: "Added" },
  { key: "REMOVE", label: "Removed" },
  { key: "QTY_CHANGE", label: "Qty change" },
  { key: "CHECKOUT_STARTED", label: "Started checkout" },
  { key: "CHECKOUT_ABANDONED", label: "Abandoned" },
  { key: "CHECKOUT_COMPLETED", label: "Completed" },
];

const META: Record<
  FilterKey,
  { icon: React.ComponentType<{ className?: string }>; tone: string; label: string }
> = {
  all: { icon: Activity, tone: "bg-zinc-100 text-zinc-700", label: "Event" },
  ADD: { icon: Plus, tone: "bg-emerald-50 text-emerald-700", label: "Added to cart" },
  REMOVE: { icon: Minus, tone: "bg-rose-50 text-rose-700", label: "Removed" },
  QTY_CHANGE: { icon: RefreshCcw, tone: "bg-sky-50 text-sky-700", label: "Qty changed" },
  CLEAR: { icon: Trash2, tone: "bg-zinc-100 text-zinc-700", label: "Cart cleared" },
  CHECKOUT_STARTED: {
    icon: ShoppingBag,
    tone: "bg-rose-50 text-rose-700",
    label: "Started checkout",
  },
  CHECKOUT_ABANDONED: {
    icon: XCircle,
    tone: "bg-amber-50 text-amber-700",
    label: "Abandoned checkout",
  },
  CHECKOUT_COMPLETED: {
    icon: CheckCircle2,
    tone: "bg-emerald-50 text-emerald-700",
    label: "Order placed",
  },
};

export default async function CartActivitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; page?: string }>;
}) {
  await requirePath("/admin/cart-activity");
  const sp = await searchParams;
  const tab = (TABS.find((t) => t.key === sp.tab)?.key ?? "all") as FilterKey;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const PAGE_SIZE = 30;

  const where = tab === "all" ? {} : { type: tab };

  const [events, total, totals] = await Promise.all([
    db.cartEvent.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        user: { select: { id: true, email: true, name: true } },
        part: { select: { slug: true, name: true } },
      },
    }),
    db.cartEvent.count({ where }),
    Promise.all([
      db.cartEvent.count(),
      db.cartEvent.count({ where: { type: "ADD" } }),
      db.cartEvent.count({ where: { type: "REMOVE" } }),
      db.cartEvent.count({ where: { type: "QTY_CHANGE" } }),
      db.cartEvent.count({ where: { type: "CHECKOUT_STARTED" } }),
      db.cartEvent.count({ where: { type: "CHECKOUT_ABANDONED" } }),
      db.cartEvent.count({ where: { type: "CHECKOUT_COMPLETED" } }),
    ]),
  ]);
  const [tAll, tAdd, tRemove, , tStart, tAbandon, tComplete] = totals;

  const conversion =
    tStart === 0 ? 0 : Math.round((tComplete / tStart) * 100);
  const abandonRate =
    tStart === 0 ? 0 : Math.round((tAbandon / tStart) * 100);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Cart Activities</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Live feed of every cart mutation — adds, removals, qty changes, checkout
          starts, abandons, and completions. Captured with per-event IP
          geolocation so you can see exactly what shoppers are doing and from where.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard label="Total events" value={tAll} icon={<Activity className="size-3.5" />} />
        <KpiCard label="Adds" value={tAdd} icon={<Plus className="size-3.5" />} tone="emerald" />
        <KpiCard label="Removes" value={tRemove} icon={<Minus className="size-3.5" />} tone="rose" />
        <KpiCard label="Checkouts" value={tStart} icon={<ShoppingBag className="size-3.5" />} tone="violet" />
        <KpiCard
          label="Conversion"
          value={`${conversion}%`}
          icon={<Sparkles className="size-3.5" />}
          tone="emerald"
          hint={`${tComplete} placed of ${tStart} started`}
        />
        <KpiCard
          label="Abandon rate"
          value={`${abandonRate}%`}
          icon={<XCircle className="size-3.5" />}
          tone="amber"
          hint={`${tAbandon} abandoned of ${tStart} started`}
        />
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border bg-card p-1.5">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/cart-activity${t.key === "all" ? "" : `?tab=${t.key}`}`}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              tab === t.key
                ? "bg-brand-carbon text-white"
                : "text-muted-foreground hover:bg-muted/60"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {events.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            <Activity className="mx-auto mb-3 size-6 text-zinc-300" />
            No cart activity to show yet — adds, qty changes, and checkout
            attempts will appear here in real time.
          </div>
        ) : (
          events.map((e) => {
            const m = META[(e.type as FilterKey) ?? "all"] ?? META.all;
            const Icon = m.icon;
            const who =
              e.user?.name?.trim() ||
              e.user?.email ||
              e.email ||
              (e.sessionId ? `Guest · ${e.sessionId.slice(0, 6)}` : "Anonymous");
            const location = [
              [e.city, e.region].filter(Boolean).join(", "),
              e.country ? countryName(e.country) : null,
            ]
              .filter((s): s is string => Boolean(s) && s !== "Unknown")
              .join(" · ");
            const ago = formatDistanceToNowStrict(new Date(e.createdAt));
            return (
              <div
                key={e.id}
                className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {e.part?.slug ? (
                      <Link
                        href={`/parts/${e.part.slug}`}
                        target="_blank"
                        className="line-clamp-2 text-sm font-semibold text-zinc-900 hover:text-brand-torch hover:underline"
                      >
                        {e.title ?? e.part.name}
                      </Link>
                    ) : (
                      <span className="line-clamp-2 text-sm font-semibold text-zinc-700">
                        {e.title ?? "—"}
                      </span>
                    )}
                    {e.quantity != null && e.priceCents != null && (
                      <p className="mt-0.5 text-[11px] text-zinc-500">
                        {e.quantity} × {formatPrice(e.priceCents)}
                      </p>
                    )}
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${m.tone}`}
                  >
                    <Icon className="size-3" /> {m.label}
                  </span>
                </div>
                <p className="mt-2 text-xs text-zinc-500">
                  <span className="font-semibold text-zinc-700">{ago} ago</span>
                  {e.itemCount != null && e.subtotalCents != null
                    ? ` · ${e.itemCount} items · ${formatPrice(e.subtotalCents)}`
                    : ""}{" "}
                  · {who}
                </p>
                {(location || e.ipAddress) && (
                  <p className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-zinc-500">
                    {location && (
                      <span className="inline-flex items-center gap-1">
                        <Globe className="size-3 text-zinc-400" /> {location}
                      </span>
                    )}
                    {e.ipAddress && (
                      <span className="font-mono text-[10px] text-zinc-400">
                        {e.ipAddress}
                      </span>
                    )}
                  </p>
                )}
                {e.orderNumber && (
                  <div className="mt-3">
                    <Link
                      href={`/admin/orders/${e.orderNumber}`}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                    >
                      <Package className="size-3" />
                      {e.orderNumber.slice(0, 14)}…
                    </Link>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Events table */}
      <div className="hidden overflow-hidden rounded-2xl border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-[11px] font-bold uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Cart</th>
              <th className="px-4 py-3">Shopper</th>
              <th className="px-4 py-3">Location (IP)</th>
              <th className="px-4 py-3">Order</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {events.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-16 text-center text-sm text-muted-foreground">
                  <Activity className="mx-auto mb-3 size-6 text-muted-foreground/50" />
                  No cart activity to show yet — adds, qty changes, and checkout
                  attempts will appear here in real time.
                </td>
              </tr>
            ) : (
              events.map((e) => {
                const m = META[(e.type as FilterKey) ?? "all"] ?? META.all;
                const Icon = m.icon;
                const who =
                  e.user?.name?.trim() ||
                  e.user?.email ||
                  e.email ||
                  (e.sessionId ? `Guest · ${e.sessionId.slice(0, 6)}` : "Anonymous");
                const location = [
                  [e.city, e.region].filter(Boolean).join(", "),
                  e.country ? countryName(e.country) : null,
                ]
                  .filter((s): s is string => Boolean(s) && s !== "Unknown")
                  .join(" · ");
                const ago = formatDistanceToNowStrict(new Date(e.createdAt));
                return (
                  <tr key={e.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 align-top">
                      <p className="font-semibold text-zinc-900">{ago} ago</p>
                      <p className="mt-0.5 text-[10px] tabular-nums text-zinc-400">
                        {new Date(e.createdAt).toLocaleString("en-GB", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${m.tone}`}
                      >
                        <Icon className="size-3" /> {m.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top">
                      {e.part?.slug ? (
                        <Link
                          href={`/parts/${e.part.slug}`}
                          target="_blank"
                          className="font-semibold text-zinc-900 hover:text-brand-torch hover:underline"
                        >
                          {e.title ?? e.part.name}
                        </Link>
                      ) : (
                        <span className="text-zinc-500">{e.title ?? "—"}</span>
                      )}
                      {e.quantity != null && e.priceCents != null && (
                        <p className="mt-0.5 text-[11px] text-zinc-500">
                          {e.quantity} × {formatPrice(e.priceCents)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-xs text-zinc-600">
                      {e.itemCount != null && e.subtotalCents != null ? (
                        <>
                          {e.itemCount} items · <span className="font-semibold">{formatPrice(e.subtotalCents)}</span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <p className="truncate text-xs font-semibold text-zinc-900">
                        {who}
                      </p>
                      {e.email && e.email !== who && (
                        <p className="truncate text-[11px] text-zinc-500">{e.email}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-xs text-zinc-600">
                      {location ? (
                        <span className="inline-flex items-center gap-1">
                          <Globe className="size-3 text-zinc-400" /> {location}
                        </span>
                      ) : (
                        "—"
                      )}
                      {e.ipAddress && (
                        <p className="mt-0.5 font-mono text-[10px] text-zinc-400">{e.ipAddress}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      {e.orderNumber ? (
                        <Link
                          href={`/admin/orders/${e.orderNumber}`}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Package className="size-3" />
                          {e.orderNumber.slice(0, 14)}…
                        </Link>
                      ) : (
                        <span className="text-zinc-300">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pageCount > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <p>
            Page {page} of {pageCount} · {total.toLocaleString()} event
            {total === 1 ? "" : "s"}
          </p>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={makeUrl({ tab, page: page - 1 })}
                className="rounded-md border bg-card px-3 py-1.5 font-semibold hover:bg-muted"
              >
                ← Prev
              </Link>
            )}
            {page < pageCount && (
              <Link
                href={makeUrl({ tab, page: page + 1 })}
                className="rounded-md border bg-card px-3 py-1.5 font-semibold hover:bg-muted"
              >
                Next →
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function makeUrl({ tab, page }: { tab: FilterKey; page: number }) {
  const params = new URLSearchParams();
  if (tab !== "all") params.set("tab", tab);
  if (page > 1) params.set("page", String(page));
  const s = params.toString();
  return `/admin/cart-activity${s ? `?${s}` : ""}`;
}

function KpiCard({
  label,
  value,
  icon,
  tone = "zinc",
  hint,
}: {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  tone?: "zinc" | "emerald" | "rose" | "violet" | "amber";
  hint?: string;
}) {
  const tones: Record<typeof tone, string> = {
    zinc: "from-zinc-300/30 to-zinc-300/0",
    emerald: "from-emerald-300/40 to-emerald-500/0",
    rose: "from-rose-300/40 to-rose-500/0",
    violet: "from-rose-300/40 to-rose-500/0",
    amber: "from-amber-300/40 to-amber-500/0",
  };
  return (
    <div className="relative overflow-hidden rounded-2xl border bg-card p-5">
      <div
        className={`pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-gradient-to-br ${tones[tone]} blur-2xl`}
      />
      <div className="relative">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {icon}
          {label}
        </div>
        <div className="mt-2 text-2xl font-semibold tabular-nums">
          {typeof value === "number" ? value.toLocaleString() : value}
        </div>
        {hint && (
          <p className="mt-1 text-[10px] text-muted-foreground">{hint}</p>
        )}
      </div>
    </div>
  );
}
