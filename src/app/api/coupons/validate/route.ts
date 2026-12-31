import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { repriceCart } from "@/lib/checkout";
import { applyCoupon } from "@/lib/coupons";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  code: z.string().trim().min(1).max(40),
  items: z
    .array(z.object({ slug: z.string().min(1), qty: z.number().int().positive().max(99) }))
    .min(1),
});

/** Preview a coupon against the current cart (server-repriced). Returns the
 *  discount so the cart UI can show the adjusted total before checkout. */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, reason: "Invalid request." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, reason: "Enter a code and add items to your cart." }, { status: 400 });
  }

  const priced = await repriceCart(parsed.data.items);
  if (priced.lines.length === 0) {
    return NextResponse.json({ ok: false, reason: "Your cart is empty." }, { status: 409 });
  }

  const result = await applyCoupon(parsed.data.code, priced);
  if (!result.ok) return NextResponse.json({ ok: false, reason: result.reason });

  return NextResponse.json({
    ok: true,
    code: result.coupon.code,
    discountCents: result.coupon.discountCents,
    subtotalCents: priced.subtotalCents,
    totalCents: Math.max(0, priced.totalCents - result.coupon.discountCents),
  });
}
