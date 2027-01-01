import Link from "next/link";
import { notFound } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import {
  Bell,
  ChevronLeft,
  Eye,
  Globe,
  Mail,
  MapPin,
  MonitorSmartphone,
  MousePointerClick,
  ShieldAlert,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
} from "lucide-react";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { countryName } from "@/lib/country-names";

export const dynamic = "force-dynamic";

type TimelineEvent = {
  at: Date;
  kind:
    | "page"
    | "cart"
    | "newsletter"
    | "pwa-install"
    | "push-subscribe"
    | "push-click"
    | "order";
  title: string;
  sub?: string;
  meta?: string;
  href?: string;
};

export default async function VisitorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePath("/admin/visitors");
  const { id } = await params;
  const visitor = await db.visitor.findUnique({ where: { id } });
  if (!visitor) notFound();

  const [pageviews, cartEvents, clicks, orders] = await Promise.all([
    db.pageView.findMany({
      where: { sessionId: visitor.sessionId },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    // Match cart events by sessionId OR (if known) email. Captures cart
    // activity that fired before the visitor's sessionId was linked, or
    // on a different device where the user typed the same email at
    // checkout / fast-order.
    db.cartEvent.findMany({
      where: visitor.email
        ? {
            OR: [
              { sessionId: visitor.sessionId },
              { email: visitor.email },
            ],
          }
        : { sessionId: visitor.sessionId },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.notificationClick.findMany({
      where: { sessionId: visitor.sessionId },
      include: { announcement: { select: { title: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.order.findMany({
      where: visitor.email
        ? { OR: [{ email: visitor.email }] }
        : { id: "__none__" },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        number: true,
        status: true,
        totalCents: true,
        createdAt: true,
      },
    }),
  ]);

  // Compose the unified timeline (most recent first).
  const timeline: TimelineEvent[] = [];

  for (const pv of pageviews) {
    // Raw paths read poorly — home is just "/". Show a friendly page label as
    // the title and keep the exact path (+ referrer) as the subtitle.
    const rawPath = (pv.path || "/").split(/[?#]/)[0] || "/";
    timeline.push({
      at: pv.createdAt,
      kind: "page",
      title: `Viewed ${humanizePage(pv.path)}`,
      sub: [rawPath, pv.refererDomain ? `from ${pv.refererDomain}` : null]
        .filter(Boolean)
        .join(" · "),
      meta: [pv.device, pv.browser].filter(Boolean).join(" · ") || undefined,
    });
  }
  for (const ce of cartEvents) {
    const sub = ce.title ?? "";
    timeline.push({
      at: ce.createdAt,
      kind: "cart",
      title: humanizeCartEvent(ce.type),
      sub: sub || undefined,
      meta:
        ce.subtotalCents != null
          ? `Subtotal $${(ce.subtotalCents / 100).toFixed(2)}`
          : undefined,
      href: ce.orderNumber ? `/admin/orders/${ce.orderNumber}` : undefined,
    });
  }
  for (const c of clicks) {
    timeline.push({
      at: c.createdAt,
      kind: "push-click",
      title: "Tapped a push notification",
      sub: c.announcement?.title,
    });
  }
  for (const o of orders) {
    timeline.push({
      at: o.createdAt,
      kind: "order",
      title: `Placed order #${o.number}`,
      sub: `${o.status} · $${(o.totalCents / 100).toFixed(2)}`,
      href: `/admin/orders/${o.number}`,
    });
  }
  if (visitor.newsletterSubAt) {
    timeline.push({
      at: visitor.newsletterSubAt,
      kind: "newsletter",
      title: "Subscribed to the newsletter",
      sub: visitor.email ?? undefined,
    });
  }
  if (visitor.pwaInstalledAt) {
    timeline.push({
      at: visitor.pwaInstalledAt,
      kind: "pwa-install",
      title: "Installed the PWA",
    });
  }
  if (visitor.pushSubscribedAt) {
    timeline.push({
      at: visitor.pushSubscribedAt,
      kind: "push-subscribe",
      title: "Enabled push notifications",
    });
  }

  timeline.sort((a, b) => b.at.getTime() - a.at.getTime());

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <Link
        href="/admin/visitors"
        className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        All visitors
      </Link>

      {/* Identity card */}
      <section className="rounded-2xl border bg-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-torch/10 font-mono text-base font-bold text-brand-torch">
              {visitor.sessionId.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-muted-foreground">
                Visitor
              </p>
              <h1 className="mt-1 font-mono text-lg font-extrabold tracking-tight text-brand-carbon">
                …{visitor.sessionId.slice(-12)}
              </h1>
              {visitor.email && (
                <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 ring-1 ring-amber-200">
                  <Mail className="size-3.5" />
                  {visitor.email}
                </p>
              )}
            </div>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <p>
              First seen{" "}
              <strong className="text-zinc-900">
                {format(visitor.firstSeenAt, "MMM d, yyyy")}
              </strong>
            </p>
            <p className="mt-0.5">
              Last seen{" "}
              <strong className="text-zinc-900">
                {formatDistanceToNow(visitor.lastSeenAt, { addSuffix: true })}
              </strong>
            </p>
            <p className="mt-0.5">
              <strong className="text-zinc-900">{visitor.sessionCount}</strong> session
              {visitor.sessionCount === 1 ? "" : "s"} ·{" "}
              <strong className="text-zinc-900">{visitor.pageviews}</strong> pageview
              {visitor.pageviews === 1 ? "" : "s"}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <InfoBlock
            icon={<Globe className="size-4 text-zinc-500" />}
            label="Location"
            primary={countryName(visitor.ipCountry ?? "—")}
            secondary={
              visitor.isVpn
                ? `Via ${visitor.vpnType ?? "VPN"} — may not be their real location`
                : [visitor.ipRegion, visitor.ipCity].filter(Boolean).join(", ") || "—"
            }
            badge={
              visitor.isVpn ? (
                <span
                  title={`Connecting through a ${visitor.vpnType ?? "VPN"} — the location shown is the VPN server's, not necessarily where this person actually is. Still counted as a real visitor.`}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-rose-700 ring-1 ring-rose-200"
                >
                  <ShieldAlert className="size-2.5" />
                  {visitor.vpnType && visitor.vpnType.toLowerCase() !== "vpn" ? visitor.vpnType : "VPN"}
                </span>
              ) : null
            }
          />
          <InfoBlock
            icon={<MonitorSmartphone className="size-4 text-zinc-500" />}
            label="Device"
            primary={visitor.device ?? "—"}
            secondary={[visitor.browser, visitor.os].filter(Boolean).join(" · ") || "—"}
          />
          <InfoBlock
            icon={<MapPin className="size-4 text-zinc-500" />}
            label="Coordinates"
            primary={
              visitor.ipLatitude && visitor.ipLongitude
                ? `${visitor.ipLatitude}, ${visitor.ipLongitude}`
                : "—"
            }
            secondary="From Vercel edge geo"
          />
        </div>

        {/* Acquisition */}
        <div className="mt-5 rounded-xl bg-zinc-50 p-4 text-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
            Acquisition
          </p>
          <p className="mt-1.5 text-zinc-700">
            Landed on <strong>{visitor.firstLandingPage ?? "—"}</strong>
            {" "}from{" "}
            <strong>
              {visitor.firstUtmSource ??
                visitor.firstRefererDomain ??
                "(direct)"}
            </strong>
            {visitor.firstUtmCampaign && (
              <>
                {" "}
                · campaign <strong>{visitor.firstUtmCampaign}</strong>
              </>
            )}
            {visitor.firstUtmMedium && (
              <>
                {" "}
                · medium <strong>{visitor.firstUtmMedium}</strong>
              </>
            )}
          </p>
          {(visitor.firstUtmSource || visitor.firstRefererDomain) && (
            <p className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Traffic source
              </span>
              <span className="inline-flex items-center rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-100">
                {visitor.firstUtmSource ?? visitor.firstRefererDomain}
              </span>
              {visitor.firstUtmCampaign && (
                <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 ring-1 ring-amber-100">
                  {visitor.firstUtmCampaign}
                </span>
              )}
            </p>
          )}
          {visitor.lastRefererDomain &&
            visitor.lastRefererDomain !== visitor.firstRefererDomain && (
              <p className="mt-1 text-zinc-500">
                Most recent source: <strong>{visitor.lastRefererDomain}</strong>
              </p>
            )}
        </div>

        {/* Status pills */}
        <div className="mt-5 flex flex-wrap gap-2">
          <StatusPill icon={<Mail className="size-3.5" />} active={!!visitor.email}>
            {visitor.email ? "Email captured" : "No email"}
          </StatusPill>
          <StatusPill
            icon={<Smartphone className="size-3.5" />}
            active={!!visitor.pwaInstalledAt}
          >
            {visitor.pwaInstalledAt ? "PWA installed" : "Not installed"}
          </StatusPill>
          <StatusPill icon={<Bell className="size-3.5" />} active={!!visitor.pushSubscribedAt}>
            {visitor.pushSubscribedAt ? "Push enabled" : "Push off"}
          </StatusPill>
          <StatusPill icon={<ShoppingCart className="size-3.5" />} active={visitor.cartEvents > 0}>
            {visitor.cartEvents} cart event{visitor.cartEvents === 1 ? "" : "s"}
          </StatusPill>
          <StatusPill icon={<ShoppingBag className="size-3.5" />} active={visitor.orderCount > 0}>
            {visitor.orderCount} order{visitor.orderCount === 1 ? "" : "s"}
          </StatusPill>
        </div>
      </section>

      {/* Timeline */}
      <section className="rounded-2xl border bg-card p-6">
        <h2 className="text-lg font-semibold tracking-tight">Activity timeline</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Newest first. {timeline.length.toLocaleString()} event
          {timeline.length === 1 ? "" : "s"} recorded.
        </p>

        {timeline.length === 0 ? (
          <p className="mt-6 rounded-xl bg-zinc-50 px-4 py-8 text-center text-sm text-muted-foreground">
            No events recorded for this visitor yet.
          </p>
        ) : (
          <ol className="mt-5 space-y-3">
            {timeline.slice(0, 250).map((e, i) => (
              <li key={i} className="flex gap-3">
                <span
                  className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full ${kindColor(e.kind).bg} ${kindColor(e.kind).fg}`}
                >
                  {kindIcon(e.kind)}
                </span>
                <div className="min-w-0 flex-1 rounded-lg bg-zinc-50/60 px-3 py-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-zinc-900">
                      {e.href ? (
                        <Link href={e.href} className="hover:text-brand-torch">
                          {e.title}
                        </Link>
                      ) : (
                        e.title
                      )}
                    </p>
                    <span className="shrink-0 text-[11px] text-zinc-500">
                      {format(e.at, "MMM d, h:mm a")}
                    </span>
                  </div>
                  {e.sub && <p className="mt-0.5 truncate text-xs text-zinc-600">{e.sub}</p>}
                  {e.meta && (
                    <p className="mt-0.5 text-[11px] text-zinc-400">{e.meta}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

/** Turn a URL path into a readable page name for the activity timeline. */
function humanizePage(raw: string): string {
  const path = (raw || "/").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (path === "/") return "Home";
  const seg = path.split("/").filter(Boolean);
  const tc = (s: string) =>
    s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
  const [a, b, c] = seg;
  switch (a) {
    case "collections":
      return b ? `${tc(b)} collection` : "Collections";
    case "products":
      return b ? `${tc(b)} (product)` : "Products";
    case "blog":
      return b ? `${tc(b)} (blog)` : "Blog";
    case "strains":
      return b ? `${tc(b)} (strain)` : "Strains";
    case "thca-flower":
      if (c) return `${tc(c)}, ${tc(b)} (location)`;
      if (b) return `${tc(b)} THCa (state)`;
      return "THCa by state";
    case "policies":
      return b ? `${tc(b)} (policy)` : "Policies";
    case "pages":
      return b ? tc(b) : "Page";
    default:
      return tc(seg[seg.length - 1] ?? path);
  }
}

function humanizeCartEvent(t: string): string {
  switch (t) {
    case "ITEM_ADDED":
      return "Added item to cart";
    case "ITEM_REMOVED":
      return "Removed item from cart";
    case "QUANTITY_CHANGED":
      return "Changed cart quantity";
    case "CART_OPENED":
      return "Opened the cart";
    case "CHECKOUT_STARTED":
      return "Started checkout";
    case "CHECKOUT_COMPLETED":
      return "Completed checkout";
    default:
      return t.toLowerCase().replace(/_/g, " ");
  }
}

function kindColor(k: TimelineEvent["kind"]): { fg: string; bg: string } {
  switch (k) {
    case "page":
      return { fg: "text-zinc-500", bg: "bg-zinc-100" };
    case "cart":
      return { fg: "text-amber-700", bg: "bg-amber-100" };
    case "newsletter":
      return { fg: "text-amber-700", bg: "bg-amber-100" };
    case "pwa-install":
      return { fg: "text-indigo-700", bg: "bg-indigo-100" };
    case "push-subscribe":
      return { fg: "text-rose-700", bg: "bg-rose-100" };
    case "push-click":
      return { fg: "text-brand-torch", bg: "bg-brand-torch/10" };
    case "order":
      return { fg: "text-emerald-700", bg: "bg-emerald-100" };
  }
}

function kindIcon(k: TimelineEvent["kind"]) {
  const cls = "size-4";
  switch (k) {
    case "page":
      return <Eye className={cls} />;
    case "cart":
      return <ShoppingCart className={cls} />;
    case "newsletter":
      return <Mail className={cls} />;
    case "pwa-install":
      return <Smartphone className={cls} />;
    case "push-subscribe":
      return <Bell className={cls} />;
    case "push-click":
      return <MousePointerClick className={cls} />;
    case "order":
      return <ShoppingBag className={cls} />;
  }
}

function InfoBlock({
  icon,
  label,
  primary,
  secondary,
  badge,
}: {
  icon: React.ReactNode;
  label: string;
  primary: string;
  secondary: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-zinc-50 p-3">
      <div className="flex items-center gap-1.5">
        {icon}
        <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
          {label}
        </p>
        {badge}
      </div>
      <p className="mt-1 text-sm font-semibold capitalize text-brand-carbon">{primary}</p>
      <p className="text-[11px] text-zinc-500">{secondary}</p>
    </div>
  );
}

function StatusPill({
  icon,
  active,
  children,
}: {
  icon: React.ReactNode;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 ${
        active
          ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
          : "bg-zinc-50 text-zinc-500 ring-zinc-200"
      }`}
    >
      {icon}
      {children}
    </span>
  );
}

