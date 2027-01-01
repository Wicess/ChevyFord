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
  type RailKey,
} from "@/lib/payment-rails";
import { railConfig, stripeEnabled } from "@/lib/payment-methods";
import { postPaymentDetails } from "@/lib/order-payment";
import { bitcoinQrUrl } from "@/lib/crypto-qr";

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
      rail: true,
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

  // ── Bitcoin: send the details automatically ─────────────────────────────────
  // A wallet address never rotates (unlike Cash App/Zelle handles), so there is
  // nothing for the owner to decide: the buyer gets the address, QR and amount
  // immediately — on the order page, in chat and by email. Falls through to the
  // manual path only if the wallet isn't configured.
  if (railKey === "bitcoin") {
    // Already sent for this order — a repeat click or replay must not re-email.
    if (order.rail === "MANUAL_BITCOIN" && order.paymentDetailsState === "DETAILS_SENT") {
      return NextResponse.json({ ok: true, chosen: railLabel(railKey), detailsSent: true });
    }
    const cfg = await railConfig("bitcoin");
    if (cfg?.enabled && cfg.destination.trim()) {
      await db.order.update({ where: { id: order.id }, data: { rail: RAIL_ENUM[railKey] as never } });
      const qrUrl = cfg.qrUrl ?? (await bitcoinQrUrl(cfg.destination).catch(() => null));
      const sent = await postPaymentDetails(order.number, {
        destination: cfg.destination.trim(),
        accountName: cfg.accountName.trim() || undefined,
        network: cfg.network ?? undefined,
        qrUrl: qrUrl ?? undefined,
      });
      if (sent.ok) {
        await alertOwner({
          title: `Bitcoin chosen · ${order.number}`,
          message: `Bitcoin chosen for ${formatPrice(order.totalCents)}. Wallet address + QR sent to the buyer automatically — watch for the transaction screenshot.`,
          tags: ["credit_card"],
          path: `/admin/orders/${order.number}`,
        });
        return NextResponse.json({ ok: true, chosen: railLabel(railKey), detailsSent: true });
      }
    }
  }

  // ── Manual rails (default path) ─────────────────────────────────────────────
  // The buyer only CHOOSES a method here — no destination is shown to them yet.
  // We record the rail and leave the order AWAITING_DETAILS; the owner then
  // sends the real payment details from the admin order page ("Send payment
  // details"), which fills the buyer's chat + email. No order minimums.
  await db.order.update({
    where: { id: order.id },
    data: {
      rail: RAIL_ENUM[railKey] as never,
      paymentDetailsState: "AWAITING_DETAILS",
    },
  });

  await alertOwner({
    title: `Payment method chosen · ${order.number}`,
    message: `${railLabel(railKey)} chosen for ${formatPrice(order.totalCents)}. Open the order and send the payment details.`,
    tags: ["credit_card"],
    path: `/admin/orders/${order.number}`,
  });

  return NextResponse.json({ ok: true, chosen: railLabel(railKey) });
}
