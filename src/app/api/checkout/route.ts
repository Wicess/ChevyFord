import { NextRequest, NextResponse } from "next/server";
import { resolveAttribution } from "@/lib/order-attribution";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { repriceCart, createOrder } from "@/lib/checkout";
import { upsertCustomerFromOrder } from "@/lib/customers";
import { applyCoupon } from "@/lib/coupons";
import { US_STATE_CODES } from "@/lib/us-states";
import { alertOwner } from "@/lib/alerts";
import { linkVisitorEmail, markVisitorMilestone } from "@/lib/analytics";
import { ensureCustomerUser } from "@/lib/customer";
import { postShopMessage } from "@/lib/chat";
import { autoSendBitcoinDetails } from "@/lib/order-payment";
import { sendOrderEmails } from "@/lib/email";
import { formatPrice } from "@/lib/utils";
import { SITE_URL } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  items: z
    .array(z.object({ slug: z.string().min(1), qty: z.number().int().positive().max(99) }))
    .min(1),
  email: z.string().email(),
  // Phone is required — the owner confirms payment and arranges delivery by
  // phone/chat/email, so we always need a reachable number. Keep digits lenient
  // (US + international) but demand a plausible length.
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number")
    .max(32)
    .regex(/[0-9]/, "Enter a valid phone number"),
  couponCode: z.string().trim().max(40).optional(),
  // The payment method picked at checkout. Only Bitcoin is acted on here (its
  // details go out with the order); other rails are set via select-rail.
  railKey: z.string().trim().max(32).optional(),
  shipping: z.object({
    fullName: z.string().trim().min(2).max(120),
    line1: z.string().trim().min(3).max(160),
    line2: z.string().trim().max(160).optional().or(z.literal("")),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().length(2),
    postalCode: z.string().trim().min(5).max(10),
  }),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid checkout data", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }
  const { items, email, phone, couponCode, shipping, railKey } = parsed.data;

  if (!US_STATE_CODES.has(shipping.state.toUpperCase())) {
    return NextResponse.json(
      {
        error:
          "Online checkout currently ships within the US. For an international order, contact us and we'll arrange it directly.",
      },
      { status: 400 },
    );
  }

  // Server-authoritative pricing — never trust the client cart for money.
  const priced = await repriceCart(items);
  if (priced.lines.length === 0) {
    return NextResponse.json(
      { error: "None of the items in your cart are available." },
      { status: 409 },
    );
  }

  // Re-validate any coupon against the server-repriced cart. If a code was
  // supplied but is no longer valid, reject so the buyer never sees a discount
  // vanish silently at the final total.
  let appliedCoupon: { id: string; code: string; discountCents: number } | null = null;
  if (couponCode) {
    const result = await applyCoupon(couponCode, priced);
    if (!result.ok) {
      return NextResponse.json({ error: result.reason, field: "couponCode" }, { status: 409 });
    }
    appliedCoupon = result.coupon;
  }
  const discountCents = appliedCoupon?.discountCents ?? 0;
  const finalTotalCents = Math.max(0, priced.totalCents - discountCents);

  const sessionId = req.cookies.get("amp_sid")?.value ?? null;

  // Where the buyer actually is (Vercel edge geo) + where the order came from.
  // Best-effort: attribution failing must never fail the order.
  const h = req.headers;
  const geo = (k: string) => {
    const v = h.get(k);
    if (!v) return null;
    try {
      return decodeURIComponent(v);
    } catch {
      return v;
    }
  };
  const attribution = await resolveAttribution({
    sessionId,
    attrCookieRaw: req.cookies.get("amp_attr")?.value ?? null,
    ownHost: h.get("host"),
  }).catch(() => null);

  const order = await createOrder({
    email,
    phone: phone || undefined,
    shipping: {
      ...shipping,
      line2: shipping.line2 || undefined,
      state: shipping.state.toUpperCase(),
    },
    priced,
    sessionId,
    coupon: appliedCoupon,
    meta: {
      ipAddress: h.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
      userAgent: h.get("user-agent")?.slice(0, 500) ?? null,
      ipCity: geo("x-vercel-ip-city"),
      ipRegion: geo("x-vercel-ip-country-region"),
      ipCountry: geo("x-vercel-ip-country"),
      ipPostalCode: geo("x-vercel-ip-postal-code"),
      ipLatitude: geo("x-vercel-ip-latitude"),
      ipLongitude: geo("x-vercel-ip-longitude"),
      ipTimezone: geo("x-vercel-ip-timezone"),
      ...(attribution ?? {}),
    },
  });

  // Bitcoin picked at checkout → attach the wallet address + QR to the order
  // now (WHAM flow), so the success page the buyer lands on already shows them.
  // The chat + email are sent below, after the invoice, so the thread reads
  // invoice → Bitcoin details. Null if the wallet isn't configured; the
  // client then falls back to select-rail and the owner sends details.
  const bitcoin =
    railKey === "bitcoin"
      ? await autoSendBitcoinDetails(order.number, { autoNotify: false, alert: false }).catch(() => null)
      : null;

  // Non-blocking post-checkout work (runs after the response is sent):
  //  • alert the owner (ntfy/Telegram),
  //  • stitch this email to the visitor row so chat + analytics recognise them,
  //  • drop the confirmation + invoice IMAGE into the customer's chat thread
  //    (unified by email) so they keep a durable copy, and
  //  • email the customer (invoice attached) + the owner.
  // Chat + invoice work with only DATABASE_URL; email no-ops until Resend is
  // configured. Every branch is isolated so one failing can't affect the rest.
  after(async () => {
    const invoiceUrl = `${SITE_URL}/orders/${order.number}/invoice`;
    await Promise.allSettled([
      // Close the cart funnel with a completed event (admin Cart Activity).
      db.cartEvent.create({
        data: {
          type: "CHECKOUT_COMPLETED",
          sessionId,
          email,
          itemCount: priced.lines.reduce((n, l) => n + l.quantity, 0),
          subtotalCents: priced.subtotalCents,
          orderId: order.id,
          orderNumber: order.number,
        },
      }),
      alertOwner({
        title: `New order · ${order.number}`,
        message: `${formatPrice(finalTotalCents)} from ${email}${appliedCoupon ? ` (coupon ${appliedCoupon.code})` : ""}. ${bitcoin ? "Bitcoin — details sent automatically." : "Send payment details."}`,
        tags: ["moneybag"],
        path: `/admin/orders/${order.number}`,
      }),
      linkVisitorEmail(sessionId, email),
      markVisitorMilestone(sessionId, "order"),
      // CRM: one contact per email, counts + "ordered from" location.
      upsertCustomerFromOrder({
        email,
        name: shipping.fullName,
        phone: phone || null,
        city: geo("x-vercel-ip-city"),
        region: geo("x-vercel-ip-country-region"),
        country: geo("x-vercel-ip-country"),
        totalCents: finalTotalCents,
      }),
      // Auto-create the customer's account from their order email and attach the
      // order to it, so they have a real profile (orders + messages) to sign
      // into with a magic link. Best-effort; never blocks the order.
      (async () => {
        const u = await ensureCustomerUser(email, shipping.fullName);
        if (u) await db.order.update({ where: { id: order.id }, data: { userId: u.id } }).catch(() => {});
      })(),
      // Invoice first, then (Bitcoin only) the pay-to details as a second
      // message — awaited in order so the thread never shows them reversed.
      (async () => {
        await postShopMessage({
          email,
          sessionId,
          name: shipping.fullName,
          body: bitcoin
            ? `Thanks for your order ${order.number}! Here's your invoice. Your Bitcoin payment details are right below — you can also track everything at ${SITE_URL}/orders/${order.number}`
            : `Thanks for your order ${order.number}! Here's your invoice. We'll send payment details next — you can track everything at ${SITE_URL}/orders/${order.number}`,
          attachmentUrl: invoiceUrl,
          attachmentType: "image/png",
          attachmentName: `invoice-${order.number}.png`,
          sender: "ADMIN",
        }).catch(() => {});
        if (bitcoin) await bitcoin.notify();
      })(),
      sendOrderEmails(order.number),
    ]);
  });

  return NextResponse.json({
    number: order.number,
    totalCents: finalTotalCents,
    discountCents,
    dropped: priced.dropped,
    bitcoinSent: !!bitcoin,
  });
}
