import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { z } from "zod";
import { repriceCart, createOrder } from "@/lib/checkout";
import { US_STATE_CODES } from "@/lib/us-states";
import { alertOwner } from "@/lib/alerts";
import { linkVisitorEmail } from "@/lib/analytics";
import { formatPrice } from "@/lib/utils";
import { SITE_URL } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  items: z
    .array(z.object({ slug: z.string().min(1), qty: z.number().int().positive().max(99) }))
    .min(1),
  email: z.string().email(),
  phone: z.string().trim().max(32).optional(),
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
  const { items, email, phone, shipping } = parsed.data;

  if (!US_STATE_CODES.has(shipping.state.toUpperCase())) {
    return NextResponse.json({ error: "We ship within the US only." }, { status: 400 });
  }

  // Server-authoritative pricing — never trust the client cart for money.
  const priced = await repriceCart(items);
  if (priced.lines.length === 0) {
    return NextResponse.json(
      { error: "None of the items in your cart are available." },
      { status: 409 },
    );
  }

  const sessionId = req.cookies.get("amp_sid")?.value ?? null;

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
  });

  // Non-blocking: alert the owner and stitch this email to the visitor row so
  // chat + analytics recognise the person later. Runs after the response.
  after(async () => {
    await Promise.allSettled([
      alertOwner({
        title: `New order · ${order.number}`,
        message: `${formatPrice(priced.totalCents)} from ${email}. Send payment details.\n${SITE_URL}/admin/orders/${order.number}`,
        tags: ["moneybag"],
      }),
      linkVisitorEmail(sessionId, email),
    ]);
  });

  return NextResponse.json({
    number: order.number,
    totalCents: priced.totalCents,
    dropped: priced.dropped,
  });
}
