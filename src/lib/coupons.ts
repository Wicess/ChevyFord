import "server-only";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import type { Repriced } from "@/lib/checkout";

export type AppliedCoupon = { id: string; code: string; discountCents: number };

export type CouponResult =
  | { ok: true; coupon: AppliedCoupon }
  | { ok: false; reason: string };

/**
 * Server-authoritative coupon validation + discount calculation. Checks active
 * window, redemption cap and minimum subtotal, then computes the discount
 * against the whole cart — or only the lines matching `appliesTo` (part or
 * category slugs) when that list is set. Discount never exceeds the eligible
 * subtotal. Used by both /api/coupons/validate (preview) and createOrder (apply).
 */
export async function applyCoupon(codeRaw: string, priced: Repriced): Promise<CouponResult> {
  const code = codeRaw.trim().toUpperCase();
  if (!code) return { ok: false, reason: "Enter a code." };

  const coupon = await db.coupon.findUnique({ where: { code } });
  if (!coupon || !coupon.isActive) return { ok: false, reason: "That code isn’t valid." };

  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) return { ok: false, reason: "This code isn’t active yet." };
  if (coupon.endsAt && coupon.endsAt < now) return { ok: false, reason: "This code has expired." };
  if (coupon.maxRedemptions != null && coupon.redemptionCount >= coupon.maxRedemptions) {
    return { ok: false, reason: "This code has reached its redemption limit." };
  }
  if (priced.subtotalCents < coupon.minSubtotalCents) {
    return { ok: false, reason: `Spend at least ${formatPrice(coupon.minSubtotalCents)} to use this code.` };
  }

  // Determine the eligible subtotal (whole cart, or just the matching lines).
  let eligible = priced.subtotalCents;
  if (coupon.appliesTo.length > 0) {
    const set = new Set(coupon.appliesTo.map((s) => s.toLowerCase()));
    const parts = await db.part.findMany({
      where: { slug: { in: priced.lines.map((l) => l.slug) } },
      select: { slug: true, category: { select: { slug: true } } },
    });
    const catBySlug = new Map(parts.map((p) => [p.slug, p.category?.slug ?? null]));
    eligible = priced.lines
      .filter((l) => {
        const cat = catBySlug.get(l.slug);
        return set.has(l.slug.toLowerCase()) || (cat != null && set.has(cat.toLowerCase()));
      })
      .reduce((n, l) => n + l.priceCents * l.quantity, 0);
    if (eligible <= 0) return { ok: false, reason: "This code doesn’t apply to the items in your cart." };
  }

  const discountCents =
    coupon.type === "PERCENT"
      ? Math.min(eligible, Math.round((eligible * coupon.value) / 100))
      : Math.min(eligible, coupon.value);

  if (discountCents <= 0) return { ok: false, reason: "This code doesn’t apply to the items in your cart." };

  return { ok: true, coupon: { id: coupon.id, code: coupon.code, discountCents } };
}
