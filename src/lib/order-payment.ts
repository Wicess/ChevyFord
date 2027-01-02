import "server-only";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { renderInvoicePngBuffer } from "@/lib/invoice";
import { postShopMessage } from "@/lib/chat";
import { railConfig } from "@/lib/payment-methods";
import { alertOwner } from "@/lib/alerts";
import { sendPaidReceipt } from "@/lib/order-paid-image";
import { bitcoinQrUrl } from "@/lib/crypto-qr";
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

/**
 * The manual-payment actions behind the admin order page, shared by the
 * WHAM-style payment panel (/api/admin/orders/[number]/payment) and the older
 * payment-details / confirm routes, so every entry point behaves identically.
 */

type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string };

/**
 * Owner sends the real payment details for the method the buyer chose. Stores
 * an instruction snapshot on the order (→ DETAILS_SENT), then fills the buyer's
 * chat (a SYSTEM message) AND emails them the details with their invoice.
 */
export async function postPaymentDetails(
  number: string,
  input: {
    destination: string;
    accountName?: string;
    network?: string;
    instructions?: string;
    qrUrl?: string;
  },
  opts: {
    /** false → don't schedule the chat + email; the caller runs `notify` itself
     *  (checkout does, so the Bitcoin message lands AFTER the invoice). */
    autoNotify?: boolean;
  } = {},
): Promise<Result<{ snapshot: InstructionSnapshot; isCrypto: boolean; notify: () => Promise<void> }>> {
  const { destination, accountName, network, instructions, qrUrl } = input;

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
  if (!order) return { ok: false, status: 404, error: "Order not found" } as const;
  if (order.paymentDetailsState === "PAID") {
    return { ok: false, status: 409, error: "This order is already paid." } as const;
  }

  const railKey: RailKey | null = order.rail ? RAIL_FROM_ENUM[order.rail] ?? null : null;
  if (!railKey || !isManualRail(railKey)) {
    return {
      ok: false,
      status: 400,
      error: "The buyer hasn't chosen a manual payment method for this order yet.",
    } as const;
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
    qrUrl: qrUrl || null,
    accountName: accountName || null,
    handle: destination,
  };

  await db.order.update({
    where: { id: order.id },
    data: {
      rail: order.rail,
      paymentInstructions: snapshot as never,
      paymentDetailsState: "DETAILS_SENT",
      paymentDetailsSentAt: new Date(),
    },
  });

  // Chat + email, off the response path so the owner's click returns instantly.
  const notify = async () => {
    const amount = formatPrice(order.totalCents);
    const destIsUrl = /^https?:\/\//i.test(destination);
    // `[[copy:…]]` tokens render as tap-to-copy chips in the chat (WHAM
    // pattern) — a wallet address or handle must never be hand-typed.
    const chatBody = isCryptoRail(railKey)
      ? // Bitcoin (WHAM wording): short, scannable, the address one tap away.
        // The receive address is static, so it's safe to leave in the thread
        // permanently — the one surface the buyer always comes back to.
        [
          `${label} payment details for order ${order.number}${net ? ` · ${net}` : ""}`,
          `Amount to send: ${amount}`,
          "",
          "Send to this address — tap to copy:",
          `[[copy:${destination}]]`,
          "",
          "Once you've sent it, reply here with a screenshot or your transaction ID (TX ID) and we'll verify your order.",
        ].join("\n")
      : [
          `Here's how to pay for order ${order.number} — ${amount} 💳`,
          "",
          `${label}${accountName ? ` · ${accountName}` : ""} — ${destIsUrl ? "tap to pay:" : "send to:"}`,
          destIsUrl ? destination : `[[copy:${destination}]]`,
          net ? `Network: ${net}` : null,
          // The plain figure copies cleanly into a payment app's amount field.
          `Amount: [[copy:${(order.totalCents / 100).toFixed(2)}]]`,
          `Reference / note: [[copy:${order.number}]]`,
          "",
          snapshot.instructions,
          "",
          "After you pay, send your payment screenshot right here so we can confirm and ship.",
        ]
          .filter((l) => l !== null)
          .join("\n");
    await postShopMessage({
      email: order.email,
      sessionId: order.sessionId,
      name: order.shipFullName,
      body: chatBody,
      // Crypto: the receive QR rides along so the buyer can scan it from chat.
      ...(snapshot.qrUrl
        ? { attachmentUrl: snapshot.qrUrl, attachmentType: "image/png", attachmentName: `${label} QR code.png` }
        : {}),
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
        ${snapshot.qrUrl ? `<p style="margin:0 0 16px;text-align:center"><img src="${snapshot.qrUrl}" width="220" height="220" alt="${esc(label)} QR code for ${esc(destination)}" style="display:inline-block;width:220px;height:220px;border:1px solid #eee;border-radius:16px;padding:8px;background:#fff"><br><span style="font-size:12px;color:#666">Scan with your wallet app, or copy the address above.</span></p>` : ""}
        <p style="white-space:pre-wrap;margin:0 0 16px">${esc(snapshot.instructions)}</p>
        <p style="margin:0 0 16px"><a href="${orderUrl}" style="display:inline-block;background:#c2182b;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600">Upload your payment screenshot</a></p>
        <p style="margin:0;color:#666;font-size:13px">Your invoice is attached. — ${SITE.name}<br><a href="${SITE_URL}" style="color:#c2182b">${SITE.domain}</a></p>
      </div>`,
      attachments: invoice ? [{ filename: `invoice-${order.number}.png`, content: invoice }] : undefined,
    }).catch(() => {});
  };
  if (opts.autoNotify !== false) after(notify);


  revalidatePath(`/admin/orders/${order.number}`);
  revalidatePath(`/orders/${order.number}`);
  return { ok: true, snapshot, isCrypto: isCryptoRail(railKey), notify };
}

/** Owner confirms the money arrived: PAID + CONFIRMED + a payment record. */
export async function markOrderPaid(number: string, note = "Manually confirmed by owner"): Promise<Result> {
  const order = await db.order.findUnique({
    where: { number },
    select: { id: true, number: true, totalCents: true, rail: true, paymentDetailsState: true, status: true },
  });
  if (!order) return { ok: false, status: 404, error: "Order not found" };
  if (order.paymentDetailsState === "PAID") return { ok: true };
  // Only a pending order moves to CONFIRMED — never pull a shipped/delivered one back.
  await db.order.update({
    where: { id: order.id },
    data: {
      paymentDetailsState: "PAID",
      ...(order.status === "PENDING" ? { status: "CONFIRMED" as const } : {}),
      paidAt: new Date(),
      payments: {
        create: { rail: order.rail ?? "MANUAL_CASHAPP", amountCents: order.totalCents, note },
      },
    },
  });
  await alertOwner({
    title: `Order paid · ${order.number}`,
    message: "Marked PAID. Generate tracking and ship.",
    tags: ["white_check_mark"],
    path: `/admin/orders/${order.number}`,
  }).catch(() => {});
  // The "Paid" receipt (chat + email), then the rating card under it, once
  // the money is confirmed. After the response, so rendering never slows the
  // admin, and never able to fail the confirmation itself. markOrderPaid
  // returns early for an already-paid order, so this fires once.
  after(() => sendPaidReceipt(order.id).catch((err) => console.error("[order paid] receipt", err)));
  revalidatePath(`/admin/orders/${order.number}`);
  revalidatePath("/admin/orders");
  revalidatePath(`/orders/${order.number}`);
  return { ok: true };
}

/** Owner rejects the proof — the buyer is asked to re-check and re-submit. */
export async function rejectOrderPayment(number: string): Promise<Result> {
  const order = await db.order.findUnique({ where: { number }, select: { id: true, number: true } });
  if (!order) return { ok: false, status: 404, error: "Order not found" };
  await db.order.update({ where: { id: order.id }, data: { paymentDetailsState: "REJECTED" } });
  revalidatePath(`/admin/orders/${order.number}`);
  revalidatePath(`/orders/${order.number}`);
  return { ok: true };
}

/**
 * Bitcoin needs no owner step: the receive address never rotates (unlike the
 * Cash App / Zelle handles), so the moment a buyer picks it we attach the
 * address + QR to the order (→ DETAILS_SENT, shown on the success page) and
 * queue the chat + email. Same as WHAM. Returns null when the wallet isn't
 * configured, so the caller falls back to the owner-sends-details path.
 */
export async function autoSendBitcoinDetails(
  number: string,
  opts: { autoNotify?: boolean; alert?: boolean } = {},
): Promise<{ notify: () => Promise<void> } | null> {
  const cfg = await railConfig("bitcoin");
  const destination = cfg?.destination.trim();
  if (!cfg?.enabled || !destination) return null;

  const order = await db.order.update({
    where: { number },
    data: { rail: "MANUAL_BITCOIN" },
    select: { number: true, totalCents: true },
  });
  const qrUrl = cfg.qrUrl ?? (await bitcoinQrUrl(destination).catch(() => null));
  const sent = await postPaymentDetails(
    order.number,
    {
      destination,
      accountName: cfg.accountName.trim() || undefined,
      network: cfg.network ?? undefined,
      qrUrl: qrUrl ?? undefined,
    },
    { autoNotify: opts.autoNotify },
  );
  if (!sent.ok) return null;

  if (opts.alert !== false) await alertOwner({
    title: `Bitcoin chosen · ${order.number}`,
    message: `Bitcoin chosen for ${formatPrice(order.totalCents)}. Wallet address + QR sent to the buyer automatically — watch for the transaction screenshot.`,
    tags: ["credit_card"],
    path: `/admin/orders/${order.number}`,
  }).catch(() => {});
  return { notify: sent.notify };
}
