import { NextRequest, NextResponse, after } from "next/server";
import type Stripe from "stripe";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { alertOwner } from "@/lib/alerts";
import { sendPaidReceipt } from "@/lib/order-paid-image";
import { stripeEnabled } from "@/lib/payment-methods";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe webhook — marks an order PAID when its Checkout Session completes.
 * The Stripe rail is secondary and admin-toggleable; without the feature flag
 * and a signing secret this endpoint is inert.
 */
export async function POST(req: NextRequest) {
  if (!stripeEnabled() || !env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Stripe is disabled." }, { status: 400 });
  }

  const sig = req.headers.get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  const raw = await req.text();
  const { stripe } = await import("@/lib/stripe");

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, sig, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderNumber = session.metadata?.orderNumber ?? session.client_reference_id ?? undefined;
    if (orderNumber) {
      const order = await db.order.findUnique({
        where: { number: orderNumber },
        select: { id: true, number: true, totalCents: true, paymentDetailsState: true },
      });
      if (order && order.paymentDetailsState !== "PAID") {
        await db.order.update({
          where: { id: order.id },
          data: {
            paymentDetailsState: "PAID",
            status: "CONFIRMED",
            paidAt: new Date(),
            stripePaymentIntent:
              typeof session.payment_intent === "string"
                ? session.payment_intent
                : (session.payment_intent?.id ?? session.id),
            payments: {
              create: {
                rail: "STRIPE_CARD",
                amountCents: session.amount_total ?? order.totalCents,
                reference: session.id,
                note: "Stripe Checkout",
              },
            },
          },
        });
        await alertOwner({
          title: `Order paid (card) · ${order.number}`,
          message: `Stripe payment completed. Generate tracking and ship.`,
          tags: ["white_check_mark"],
          path: `/admin/orders/${order.number}`,
        });
        after(() => sendPaidReceipt(order.id).catch((err) => console.error("[stripe] receipt", err)));
      }
    }
  }

  return NextResponse.json({ received: true });
}
