import "server-only";
import { db } from "@/lib/db";
import { featureFlags } from "@/lib/env";
import { SHIPPING_RATES } from "@/lib/constants";
import { getShippingRates } from "@/lib/store-settings";

/**
 * Server-authoritative checkout. Prices, stock and shipping are always
 * re-derived from the DB — the client cart is display-only and never trusted
 * for money. Mirrors catalog visibility so draft parts are only purchasable in
 * preview mode.
 */
export type CartLine = { slug: string; qty: number };

export type RepricedLine = {
  partId: string;
  slug: string;
  name: string;
  sku: string | null;
  priceCents: number;
  quantity: number;
  image: string | null;
};

export type Repriced = {
  lines: RepricedLine[];
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  oversized: boolean;
  dropped: string[]; // slugs that were unavailable
};

export function computeShippingCents(
  subtotalCents: number,
  oversized: boolean,
  rates: { freight_cents: number; free_threshold_cents: number; standard_cents: number } = SHIPPING_RATES,
): number {
  if (oversized) return rates.freight_cents;
  if (subtotalCents >= rates.free_threshold_cents) return 0;
  return rates.standard_cents;
}

export async function repriceCart(items: CartLine[]): Promise<Repriced> {
  const slugs = [...new Set(items.map((i) => i.slug))];
  const visibility = featureFlags.catalogPreview ? {} : { active: true };
  const parts = await db.part.findMany({
    where: { slug: { in: slugs }, ...visibility },
    select: {
      id: true,
      slug: true,
      name: true,
      sku: true,
      priceCents: true,
      stock: true,
      oversized: true,
      images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
    },
  });
  const bySlug = new Map(parts.map((p) => [p.slug, p]));

  const lines: RepricedLine[] = [];
  const dropped: string[] = [];
  let oversized = false;

  for (const item of items) {
    const p = bySlug.get(item.slug);
    if (!p) {
      dropped.push(item.slug);
      continue;
    }
    const qty = Math.max(1, Math.min(item.qty, p.stock > 0 ? p.stock : 1));
    if (p.oversized) oversized = true;
    lines.push({
      partId: p.id,
      slug: p.slug,
      name: p.name,
      sku: p.sku,
      priceCents: p.priceCents,
      quantity: qty,
      image: p.images[0]?.url ?? null,
    });
  }

  const subtotalCents = lines.reduce((n, l) => n + l.priceCents * l.quantity, 0);
  const rates = await getShippingRates();
  const shippingCents = lines.length ? computeShippingCents(subtotalCents, oversized, rates) : 0;
  const taxCents = 0; // sales tax reconciled at fulfillment (no processor in-line)
  return {
    lines,
    subtotalCents,
    shippingCents,
    taxCents,
    totalCents: subtotalCents + shippingCents + taxCents,
    oversized,
    dropped,
  };
}

/** AMP-XXXXXX-XXXX order number (time + random, URL-safe, unguessable-ish). */
export function generateOrderNumber(): string {
  const t = Date.now().toString(36).toUpperCase();
  const r = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `AMP-${t}-${r}`;
}

/** Order columns captured at checkout for the back-office (IP geo + source). */
export type OrderMeta = {
  ipAddress: string | null;
  userAgent: string | null;
  ipCity: string | null;
  ipRegion: string | null;
  ipCountry: string | null;
  ipPostalCode: string | null;
  ipLatitude: string | null;
  ipLongitude: string | null;
  ipTimezone: string | null;
  channel: string | null;
  source: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  campaignId: string | null;
  campaignSnapshotName: string | null;
  promoterId: string | null;
  promoterSnapshotName: string | null;
  entryPage: string | null;
  refererDomain: string | null;
  pageViewCount: number;
  timeOnSiteSeconds: number | null;
  attributionVerdict: string | null;
};

export type ShippingInput = {
  fullName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
};

export async function createOrder(input: {
  email: string;
  phone?: string;
  shipping: ShippingInput;
  priced: Repriced;
  sessionId?: string | null;
  /** Applied coupon (already validated server-side via applyCoupon). */
  coupon?: { id: string; code: string; discountCents: number } | null;
  /** IP geolocation + source attribution stamped onto the order for the admin
   *  (see api/checkout → orderMeta). Every field optional. */
  meta?: Partial<OrderMeta>;
}) {
  const { email, phone, shipping, priced, sessionId, coupon, meta } = input;
  const number = generateOrderNumber();
  const discountCents = Math.min(coupon?.discountCents ?? 0, priced.subtotalCents);
  const totalCents = Math.max(0, priced.totalCents - discountCents);

  // Create the order and bump the coupon's redemption count atomically (callback
  // form — the retrying db proxy rejects the array form of $transaction).
  return db.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        number,
        email,
        phone,
        sessionId: sessionId ?? undefined,
        status: "PENDING",
        paymentDetailsState: "AWAITING_DETAILS",
        subtotalCents: priced.subtotalCents,
        shippingCents: priced.shippingCents,
        taxCents: priced.taxCents,
        discountCents,
        totalCents,
        couponId: coupon?.id ?? undefined,
        couponCode: coupon?.code ?? undefined,
        shipFullName: shipping.fullName,
        shipLine1: shipping.line1,
        shipLine2: shipping.line2,
        shipCity: shipping.city,
        shipState: shipping.state,
        shipPostal: shipping.postalCode,
        shipCountry: "US",
        ...(meta ?? {}),
        items: {
          create: priced.lines.map((l) => ({
            partId: l.partId,
            name: l.name,
            sku: l.sku,
            priceCents: l.priceCents,
            quantity: l.quantity,
            imageUrl: l.image,
          })),
        },
      },
      select: { number: true, id: true },
    });
    if (coupon) {
      await tx.coupon.update({ where: { id: coupon.id }, data: { redemptionCount: { increment: 1 } } });
    }
    return order;
  });
}
