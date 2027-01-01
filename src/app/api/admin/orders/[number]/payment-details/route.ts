import { NextResponse, type NextRequest, after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/auth";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { renderInvoicePngBuffer } from "@/lib/invoice";
import { postShopMessage } from "@/lib/chat";
import { railConfig } from "@/lib/payment-methods";
import { formatPrice } from "@/lib/utils";
import { SITE, SITE_URL } from "@/lib/constants";
import {
  RAIL_FROM_ENUM,
  railLabel,
  fillTemplate,
  isManualRail,
  isCryptoRail,
  type InstructionSnapshot,
  type RailKey,
} from "@/lib/payment-rails";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  // The owner types the handle / $cashtag / email / wallet address to pay.
  destination: z.string().trim().min(1).max(400),
  accountName: z.string().trim().max(160).optional(),
  network: z.string().trim().max(160).optional(),
  // Optional override; blank → auto-filled from the chosen rail's template.
  instructions: z.string().trim().max(4000).optional(),
});

/**
 * Owner sends the real payment details for the method the buyer chose. Stores
 * an instruction snapshot on the order (→ DETAILS_SENT), then instantly fills
 * the buyer's chat (a SYSTEM message) AND emails them the details with their
 * invoice attached — mirroring WHAM's one-click "send details".
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ number: string }> }) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  const { number } = await ctx.params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Enter the payment details." }, { status: 422 });
  }
  const { destination, accountName, network, instructions } = parsed.data;

  const order = await db.order.findUnique({
    where: { number },
    select: {
      id: true,
      number: true,
      email: true,
      sessionId: true,
      shipFullName: true,
      totalCents: true,
      rail: true,
      paymentDetailsState: true,
    },
  });
  if (!order) return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
  if (order.paymentDetailsState === "PAID") {
    return NextResponse.json({ ok: false, error: "This order is already paid." }, { status: 409 });
  }

  const railKey: RailKey | null = order.rail ? RAIL_FROM_ENUM[order.rail] ?? null : null;
  if (!railKey || !isManualRail(railKey)) {
    return NextResponse.json(
      { ok: false, error: "The buyer hasn't chosen a manual payment method for this order yet." },
      { status: 400 },
    );
  }

  const label = railLabel(railKey);
  const destLabel = accountName ? `${destination} (${accountName})` : destination;
  const cfg = await railConfig(railKey);
  const net = network || cfg?.network || null;
  const filledInstructions = (
    instructions ||
    cfg?.instructions ||
    "To pay {{amount}}, send to {{destination}} and reference order {{orderNumber}}. Then upload your payment screenshot so we can confirm and ship."
  ).trim();

  const snapshot: InstructionSnapshot = {
    railKey,
    label,
    destination: destLabel,
    network: net,
    instructions: fillTemplate(filledInstructions, {
      amount: formatPrice(order.totalCents),
      destination: destLabel,
      orderNumber: order.number,
    }),
    sentAt: new Date().toISOString(),
  };

  await db.order.update({
    where: { id: order.id },
    data: { rail: order.rail, paymentInstructions: snapshot as never, paymentDetailsState: "DETAILS_SENT" },
  });

  // Chat + email, off the response path so the owner's click returns instantly.
  after(async () => {
    const amount = formatPrice(order.totalCents);
    const destIsUrl = /^https?:\/\//i.test(destination);
    const chatLines = [
      `Here's how to pay for order ${order.number} — ${amount} 💳`,
      "",
      `${label}${accountName ? ` · ${accountName}` : ""} — ${destIsUrl ? "tap to pay:" : "send to:"}`,
      destination,
      net ? `Network: ${net}` : "",
      `Amount: ${amount}`,
      `Reference: ${order.number}`,
      "",
      snapshot.instructions,
      "",
      "After you pay, send your payment screenshot right here so we can confirm and ship.",
    ].filter(Boolean);
    await postShopMessage({
      email: order.email,
      sessionId: order.sessionId,
      name: order.shipFullName,
      body: chatLines.join("\n"),
      sender: "SYSTEM",
    }).catch(() => {});

    const invoice = await renderInvoicePngBuffer(order.number).catch(() => null);
    const esc = (s: string) => s.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c] ?? c);
    const orderUrl = `${SITE_URL}/orders/${order.number}`;
    await sendEmail({
      to: order.email,
      subject: `Payment details for order ${order.number} — ${SITE.shortName}`,
      text: [
        `Payment details for order ${order.number} (${amount})`,
        "",
        `Method: ${label}${accountName ? ` (${accountName})` : ""}`,
        `Send to: ${destination}`,
        net ? `Network: ${net}` : "",
        "",
        snapshot.instructions,
        "",
        `Upload your payment screenshot here: ${orderUrl}`,
        "",
        `— ${SITE.name}`,
      ]
        .filter(Boolean)
        .join("\n"),
      html: `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:15px;line-height:1.6;color:#111;max-width:560px">
        <h2 style="margin:0 0 4px;font-size:18px">Payment details for order ${order.number}</h2>
        <p style="margin:0 0 16px;color:#666">Amount due: <strong style="color:#111">${amount}</strong></p>
        <table style="width:100%;border-collapse:collapse;margin:0 0 16px">
          <tr><td style="padding:6px 0;color:#666;width:120px">Method</td><td style="padding:6px 0;font-weight:600">${esc(label)}${accountName ? ` (${esc(accountName)})` : ""}</td></tr>
          <tr><td style="padding:6px 0;color:#666">Send to</td><td style="padding:6px 0;font-weight:600;word-break:break-all">${esc(destination)}</td></tr>
          ${net ? `<tr><td style="padding:6px 0;color:#666">Network</td><td style="padding:6px 0">${esc(net)}</td></tr>` : ""}
          <tr><td style="padding:6px 0;color:#666">Reference</td><td style="padding:6px 0;font-weight:600">${order.number}</td></tr>
        </table>
        <p style="white-space:pre-wrap;margin:0 0 16px">${esc(snapshot.instructions)}</p>
        <p style="margin:0 0 16px"><a href="${orderUrl}" style="display:inline-block;background:#c2182b;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600">Upload your payment screenshot</a></p>
        <p style="margin:0;color:#666;font-size:13px">Your invoice is attached. — ${SITE.name}<br><a href="${SITE_URL}" style="color:#c2182b">${SITE.domain}</a></p>
      </div>`,
      attachments: invoice ? [{ filename: `invoice-${order.number}.png`, content: invoice }] : undefined,
    }).catch(() => {});
  });

  revalidatePath(`/admin/orders/${order.number}`);
  revalidatePath(`/orders/${order.number}`);
  return NextResponse.json({ ok: true, snapshot, isCrypto: isCryptoRail(railKey) });
}
