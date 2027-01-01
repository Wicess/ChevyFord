import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Compass, Eye, FileImage, Megaphone, ShieldCheck, ShieldQuestion } from "lucide-react";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { OrderStatusForm } from "@/components/admin/order-status-form";
import { OrderPaymentPanel } from "@/components/admin/order-payment-panel";
import { OrderTrackingCard } from "@/components/admin/order-tracking-card";
import { OrderInvoiceBuilder, type InvoiceInitial } from "@/components/admin/order-invoice-builder";
import { CHANNEL_META, type Channel } from "@/lib/order-attribution";
import { splitName } from "@/lib/order-contact";
import { countryName } from "@/lib/country-names";
import {
  type InstructionSnapshot,
  RAIL_FROM_ENUM,
  railLabel,
  isManualRail,
  isCryptoRail,
  detailsExpired,
} from "@/lib/payment-rails";
import { railConfig } from "@/lib/payment-methods";

export const dynamic = "force-dynamic";

const STATUS_TONE: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  CONFIRMED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  PROCESSING: "bg-sky-100 text-sky-800 border-sky-200",
  SHIPPED: "bg-blue-100 text-blue-800 border-blue-200",
  DELIVERED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  CANCELLED: "bg-zinc-100 text-zinc-600 border-zinc-200",
  REFUNDED: "bg-zinc-100 text-zinc-600 border-zinc-200",
};

export default async function AdminOrderDetail({ params }: { params: Promise<{ number: string }> }) {
  await requirePath("/admin/orders");
  const { number } = await params;
  const order = await db.order.findUnique({
    where: { number },
    include: {
      items: { include: { part: { select: { images: { orderBy: { position: "asc" }, take: 1, select: { url: true } } } } } },
      coupon: { select: { code: true } },
    },
  });
  if (!order) notFound();

  const name = splitName(order.shipFullName);
  const railKey = order.rail ? RAIL_FROM_ENUM[order.rail] ?? null : null;
  const manualRail = railKey && isManualRail(railKey) ? railKey : null;
  const cfg = manualRail ? await railConfig(manualRail) : null;
  const snap = (order.paymentInstructions as unknown as InstructionSnapshot | null) ?? null;
  const imageOf = (i: (typeof order.items)[number]) => i.imageUrl ?? i.part?.images[0]?.url ?? null;

  const invoiceInitial: InvoiceInitial = {
    orderNumber: order.number,
    client: {
      firstName: name.firstName,
      lastName: name.lastName,
      email: order.email,
      phone: order.phone ?? "",
      line1: order.shipLine1 ?? "",
      line2: order.shipLine2 ?? "",
      city: order.shipCity ?? "",
      state: order.shipState ?? "",
      postalCode: order.shipPostal ?? "",
    },
    hasTracking: Boolean(order.trackingNumber),
    paymentLabel: railKey ? railLabel(railKey) : "",
    shippingDollars: (order.shippingCents / 100).toFixed(2),
    discountDollars: (order.discountCents / 100).toFixed(2),
    taxDollars: (order.taxCents / 100).toFixed(2),
    lines: order.items.map((i) => ({
      name: i.name,
      qty: String(i.quantity),
      unit: (i.priceCents / 100).toFixed(2),
      partId: i.partId,
      sku: i.sku,
      imageUrl: imageOf(i),
    })),
  };

  const proofUrls = order.paymentProofUrls.length
    ? order.paymentProofUrls
    : order.proofImageUrl
      ? [order.proofImageUrl]
      : [];
  const location = [order.ipCity, order.ipRegion, order.ipCountry ? countryName(order.ipCountry) : null]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-5 p-4 sm:space-y-6 sm:p-6 lg:p-8">
      <Link
        href="/admin/orders"
        className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> All orders
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Order</p>
          <h1 className="break-all text-lg font-semibold tracking-tight sm:text-xl">{order.number}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{order.createdAt.toLocaleString("en-US")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {order.hiddenFromStats && (
            <Badge variant="outline" className="border-zinc-300 text-zinc-500">
              Hidden from stats
            </Badge>
          )}
          <Badge variant="outline" className={STATUS_TONE[order.status] ?? ""}>
            {order.status}
          </Badge>
        </div>
      </div>

      {/* Desktop: the action rail (payment) sits on the right; the order and its
          detail cards fill the left two-thirds. On mobile the Payment panel leads
          — that's what the owner taps the alert to handle. grid-cols-1
          (= minmax(0,1fr)) pins the phone column to the screen so a long
          unbreakable line can't push every card off the right edge. */}
      <div className="grid grid-cols-1 items-start gap-4 sm:gap-5 lg:grid-cols-3">
        <div className="order-2 min-w-0 space-y-4 sm:space-y-5 lg:order-1 lg:col-span-2">
          <div className="rounded-2xl border bg-card p-4 sm:p-6">
            <h2 className="text-base font-semibold">Items</h2>
            <ul className="mt-4 divide-y">
              {order.items.map((i) => {
                const img = imageOf(i);
                return (
                  <li key={i.id} className="flex gap-3 py-3 sm:gap-4">
                    <div className="relative size-16 shrink-0 overflow-hidden rounded bg-muted">
                      {img && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt={i.name} className="size-full object-cover" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold">{i.name}</p>
                      {i.sku && <p className="text-xs text-muted-foreground">SKU {i.sku}</p>}
                      <p className="text-xs text-muted-foreground">
                        Qty {i.quantity} × {formatPrice(i.priceCents)}
                      </p>
                    </div>
                    <p className="shrink-0 font-bold">{formatPrice(i.priceCents * i.quantity)}</p>
                  </li>
                );
              })}
            </ul>
            <dl className="mt-4 space-y-1 border-t pt-3 text-sm">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{formatPrice(order.subtotalCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Shipping</dt>
                <dd>{order.shippingCents === 0 ? "Free" : formatPrice(order.shippingCents)}</dd>
              </div>
              {order.taxCents > 0 && (
                <div className="flex justify-between">
                  <dt>Tax</dt>
                  <dd>{formatPrice(order.taxCents)}</dd>
                </div>
              )}
              {order.discountCents > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <dt>Discount {order.coupon?.code && `· ${order.coupon.code}`}</dt>
                  <dd>-{formatPrice(order.discountCents)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t pt-2 font-bold">
                <dt>Total</dt>
                <dd>{formatPrice(order.totalCents)}</dd>
              </div>
            </dl>
            <a
              href={`/orders/${order.number}/invoice`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-torch hover:underline"
            >
              <FileImage className="size-3.5" /> Customer&rsquo;s invoice as sent
            </a>
          </div>

          <OrderInvoiceBuilder initial={invoiceInitial} />

          {/* Detail + action cards pack into a gap-free two-column masonry. */}
          <div className="columns-1 gap-4 sm:gap-5 md:columns-2 [&>*]:mb-4 [&>*]:break-inside-avoid sm:[&>*]:mb-5">
            <div className="rounded-2xl border bg-card p-5">
              <h3 className="font-bold uppercase">Customer</h3>
              <p className="mt-2 break-all text-sm">{order.email}</p>
              {order.shipFullName && <p className="text-xs text-muted-foreground">{order.shipFullName}</p>}
              {order.phone && <p className="text-xs text-muted-foreground">{order.phone}</p>}
              {location && <p className="mt-2 text-xs text-muted-foreground">Ordered from {location}</p>}
              {order.ipAddress && <p className="font-mono text-[11px] text-muted-foreground">IP {order.ipAddress}</p>}
            </div>

            {order.shipLine1 && (
              <div className="rounded-2xl border bg-card p-5">
                <h3 className="font-bold uppercase">Ship to</h3>
                <p className="mt-2 text-sm">
                  {order.shipFullName}
                  <br />
                  {order.shipLine1}
                  {order.shipLine2 && `, ${order.shipLine2}`}
                  <br />
                  {order.shipCity}, {order.shipState} {order.shipPostal}
                </p>
              </div>
            )}

            <div className="rounded-2xl border bg-card p-5">
              <h3 className="font-bold uppercase">Update</h3>
              <OrderStatusForm orderNumber={order.number} status={order.status} />
              {order.cancellationReason && (
                <p className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-600">
                  Cancelled: {order.cancellationReason}
                </p>
              )}
            </div>

            <OrderTrackingCard
              orderNumber={order.number}
              carrier={order.carrier}
              trackingNumber={order.trackingNumber}
              trackingUrl={order.trackingUrl}
              shippedAt={order.shippedAt?.toISOString() ?? null}
            />

            <OrderSourceCard order={order} />
          </div>
        </div>

        <aside id="payment" className="order-1 min-w-0 scroll-mt-24 lg:order-2">
          <OrderPaymentPanel
            payment={{
              orderNumber: order.number,
              state: order.paymentDetailsState,
              methodKey: railKey,
              methodLabel: railKey ? railLabel(railKey) : null,
              canPost: !!manualRail,
              isCrypto: railKey ? isCryptoRail(railKey) : false,
              destination: snap?.destination ?? null,
              network: snap?.network ?? null,
              sentAt: snap?.sentAt ?? null,
              expired: snap ? detailsExpired(snap.railKey, snap.sentAt) : false,
              defaults: {
                handle: snap?.handle ?? cfg?.destination ?? "",
                accountName: snap?.accountName ?? cfg?.accountName ?? "",
                network: snap?.network ?? cfg?.network ?? "",
                instructions: "",
                qrUrl: snap?.qrUrl ?? "",
              },
              totalCents: order.totalCents,
              customerFirstName: name.firstName || null,
              items: order.items.map((i) => ({ title: i.name, quantity: i.quantity })),
              proofUrls,
              txRef: order.paymentTxRef,
            }}
          />
        </aside>
      </div>
    </div>
  );
}

type OrderForSourceCard = {
  channel: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  campaignSnapshotName: string | null;
  promoterSnapshotName: string | null;
  entryPage: string | null;
  refererDomain: string | null;
  pageViewCount: number;
  timeOnSiteSeconds: number | null;
  attributionVerdict: string | null;
};

function OrderSourceCard({ order }: { order: OrderForSourceCard }) {
  const channelKey = (order.channel ?? "unknown") as Channel;
  const meta = CHANNEL_META[channelKey] ?? CHANNEL_META.unknown;
  const verdict = order.attributionVerdict ?? "unknown";
  const verdictMeta =
    verdict === "high-confidence"
      ? { icon: <ShieldCheck className="size-3.5" />, tone: "bg-emerald-100 text-emerald-700", label: "High confidence" }
      : verdict === "best-guess"
        ? { icon: <ShieldQuestion className="size-3.5" />, tone: "bg-amber-100 text-amber-700", label: "Best guess" }
        : { icon: <ShieldQuestion className="size-3.5" />, tone: "bg-zinc-100 text-zinc-500", label: "Unknown" };

  return (
    <div className="min-w-0 rounded-2xl border bg-card p-4 sm:p-6">
      <h3 className="flex items-center gap-2 font-bold uppercase">
        <Compass className="size-4" /> Source
      </h3>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${meta.tone}`}>
          {meta.label}
        </span>
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${verdictMeta.tone}`}>
          {verdictMeta.icon}
          {verdictMeta.label}
        </span>
      </div>

      {order.campaignSnapshotName && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50/50 p-3">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-700">
            <Megaphone className="size-3" /> Campaign
          </div>
          <p className="mt-1 text-sm font-semibold text-rose-900">{order.campaignSnapshotName}</p>
          {order.promoterSnapshotName && <p className="text-xs text-rose-700">via {order.promoterSnapshotName}</p>}
        </div>
      )}

      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
        <SourceRow label="utm_source" value={order.utmSource} />
        <SourceRow label="utm_medium" value={order.utmMedium} />
        <SourceRow label="utm_campaign" value={order.utmCampaign} />
        <SourceRow label="utm_content" value={order.utmContent} />
        <SourceRow label="utm_term" value={order.utmTerm} />
        <SourceRow label="Referer" value={order.refererDomain} />
      </dl>

      <div className="mt-4 space-y-2 border-t pt-3">
        <SourceLine icon={<Eye className="size-3.5" />} label="Entry page" value={order.entryPage ?? "—"} mono />
        <SourceLine icon={<Eye className="size-3.5" />} label="Page views" value={order.pageViewCount.toString()} />
        <SourceLine icon={<Clock className="size-3.5" />} label="Time on site" value={formatDuration(order.timeOnSiteSeconds)} />
      </div>
    </div>
  );
}

function SourceRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="truncate font-mono text-xs">{value || "—"}</dd>
    </div>
  );
}

function SourceLine({ icon, label, value, mono }: { icon: React.ReactNode; label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-2 text-xs">
      <span className="inline-flex shrink-0 items-center gap-1.5 text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className={`min-w-0 truncate text-right ${mono ? "font-mono" : "font-semibold"}`}>{value}</span>
    </div>
  );
}

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds === undefined) return "—";
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m < 60) return `${m}m ${s}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
