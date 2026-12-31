import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { alertOwner } from "@/lib/alerts";
import { formatPrice } from "@/lib/utils";
import { SITE_URL } from "@/lib/constants";
import {
  ALL_RAIL_KEYS,
  RAIL_ENUM,
  railLabel,
  railMinCents,
  type RailKey,
} from "@/lib/payment-rails";
import {
  getManualRails,
  resolveManualRailSnapshot,
  stripeEnabled,
} from "@/lib/payment-methods";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  railKey: z.enum(ALL_RAIL_KEYS as [RailKey, ...RailKey[]]),
});

export async function POST(req: NextRequest, ctx: { params: Promise<{ number: string }> }) {
  const { number } = await ctx.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Pick a valid payment method." }, { status: 400 });
  }
  const { railKey } = parsed.data;

  const order = await db.order.findUnique({
    where: { number },
    select: {
      id: true,
      number: true,
      email: true,
      totalCents: true,
      subtotalCents: true,
      paymentDetailsState: true,
    },
  });
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  if (order.paymentDetailsState === "PAID") {
    return NextResponse.json({ error: "This order is already paid." }, { status: 409 });
  }

  // ── Stripe card rail (secondary, admin-toggleable) ──────────────────────────
  if (railKey === "stripe-card") {
    if (!stripeEnabled()) {
      return NextResponse.json({ error: "Card payment isn't available." }, { status: 400 });
    }
    const { stripe } = await import("@/lib/stripe");
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      success_url: `${SITE_URL}/orders/${order.number}?paid=1&openchat=1`,
      cancel_url: `${SITE_URL}/orders/${order.number}`,
      customer_email: order.email,
      client_reference_id: order.number,
      metadata: { orderNumber: order.number },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: order.totalCents,
            product_data: { name: `Order ${order.number}` },
          },
        },
      ],
    });
    await db.order.update({
      where: { id: order.id },
      data: { rail: "STRIPE_CARD", stripePaymentIntent: session.id },
    });
    return NextResponse.json({ redirectUrl: session.url });
  }

  // ── Manual rails (default path) ─────────────────────────────────────────────
  // Re-check the per-rail floor server-side so a crafted request can't pick a
  // rail the subtotal doesn't qualify for.
  const rails = await getManualRails();
  const overrides: Partial<Record<RailKey, number>> = {};
  for (const r of rails) overrides[r.key] = r.minSubtotalCents;
  if (order.subtotalCents < railMinCents(railKey, overrides)) {
    return NextResponse.json(
      { error: `${railLabel(railKey)} isn't available for this order size.` },
      { status: 400 },
    );
  }

  const snapshot = await resolveManualRailSnapshot(railKey, order);
  if (!snapshot) {
    return NextResponse.json(
      { error: `${railLabel(railKey)} isn't set up yet — pick another method.` },
      { status: 400 },
    );
  }

  await db.order.update({
    where: { id: order.id },
    data: {
      rail: RAIL_ENUM[railKey] as never,
      paymentInstructions: snapshot as never,
      paymentDetailsState: "DETAILS_SENT",
    },
  });

  await alertOwner({
    title: `Payment method chosen · ${order.number}`,
    message: `${railLabel(railKey)} selected for ${formatPrice(order.totalCents)}. Awaiting proof of payment.`,
    tags: ["credit_card"],
  });

  return NextResponse.json({ snapshot });
}
