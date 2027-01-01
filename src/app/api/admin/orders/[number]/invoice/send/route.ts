import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminApi } from "@/lib/admin-api";
import { postShopMessage } from "@/lib/chat";
import { decodeInvoiceDraft } from "@/lib/invoice-draft";
import { draftToInvoiceOrder, uploadInvoicePng } from "@/lib/order-invoice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RESERVED_TEXT =
  "We've received and reserved your order.\n\n" +
  "Your verified payment details will be sent right here in the chat, as well as to the email you entered when placing your order.";

const CONFIRM_TEXT =
  "Please take a moment to check every detail on your invoice above — your name, delivery address, the parts and quantities, and the total. If it all looks correct, reply with a 👍 to confirm. If anything needs changing, just tell us here and we'll fix it before you pay.";

const INSTALL_NUDGE_TEXT =
  "📲 One quick tip — add our app to your home screen. It keeps this order, our messages and your tracking one tap away, so any update we send lands right where you can see it.\n\n" +
  "Tap the install button at the top of the chat. On iPhone: tap the Share icon in Safari, then “Add to Home Screen.”";

/**
 * Send the edited invoice IN CHAT: the rendered image first (uploaded to R2 so
 * the customer can load it), then the "received & reserved" note and the
 * check-your-details nudge. If the image fails we stop before any text, so the
 * customer never gets "we reserved your order" without the invoice and a retry
 * doesn't duplicate bubbles.
 */
export async function POST(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const gate = await adminApi("/admin/orders");
  if (gate instanceof NextResponse) return gate;
  const { number } = await params;

  const body = (await req.json().catch(() => null)) as { d?: unknown } | null;
  const draft = typeof body?.d === "string" ? decodeInvoiceDraft(body.d) : null;
  if (!draft) return NextResponse.json({ ok: false, error: "Invalid invoice data" }, { status: 400 });

  const order = await db.order.findUnique({
    where: { number },
    select: { number: true, email: true, sessionId: true, shipFullName: true },
  });
  if (!order) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
  const inv = await draftToInvoiceOrder(number, draft);
  if (!inv) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });

  let publicUrl: string;
  try {
    publicUrl = (await uploadInvoicePng(inv)).publicUrl;
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: `Could not render the invoice: ${(err as Error).message}` },
      { status: 500 },
    );
  }

  const who = { email: order.email, sessionId: order.sessionId, name: order.shipFullName };
  try {
    await postShopMessage({
      ...who,
      body: `Invoice for order ${order.number}`,
      attachmentUrl: publicUrl,
      attachmentType: "image/png",
      attachmentName: `invoice-${order.number}.png`,
      sender: "SYSTEM",
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Couldn't deliver the invoice to the customer's chat. Nothing was sent — try again." },
      { status: 502 },
    );
  }

  await postShopMessage({ ...who, body: RESERVED_TEXT, sender: "SYSTEM" }).catch(() => {});
  await postShopMessage({ ...who, body: CONFIRM_TEXT, sender: "SYSTEM" }).catch(() => {});

  // Only nudge buyers who don't already have the app on the ordering device.
  const installed = order.sessionId
    ? await db.pwaInstall
        .findFirst({ where: { sessionId: order.sessionId, uninstalledAt: null }, select: { id: true } })
        .catch(() => null)
    : null;
  if (!installed) await postShopMessage({ ...who, body: INSTALL_NUDGE_TEXT, sender: "SYSTEM" }).catch(() => {});

  return NextResponse.json({ ok: true, url: publicUrl });
}
