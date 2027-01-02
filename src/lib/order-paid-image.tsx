import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { db } from "@/lib/db";
import { uploadObject } from "@/lib/r2";
import { postShopMessage } from "@/lib/chat";
import { sendEmail } from "@/lib/email";
import { formatPrice } from "@/lib/utils";
import { CONTACT_EMAIL, SITE, SITE_DOMAIN, SITE_URL } from "@/lib/constants";
import { INVOICE_LOGO_DATA_URI, INVOICE_LOGO_W, INVOICE_LOGO_H } from "@/lib/brand-logo-data";
import { RAIL_FROM_ENUM, railLabel } from "@/lib/payment-rails";
import { sendReviewCard } from "@/lib/review-order";

/**
 * "Paid" receipt image, ported from WHAM. It goes into the buyer's chat the
 * moment their payment is confirmed (by the owner or by Stripe), with the
 * rating card right under it.
 *
 * The chat is where the buyer was told to wait for confirmation, so the "we got
 * it" moment lands there too: one clean card with the logo, the amount, and the
 * order ID written on the image itself, so a screenshot is self-explanatory
 * proof of which order was paid. A copy also goes by email, because many buyers
 * check out as guests and don't reopen the chat until they come back.
 *
 * Callers fire this only on the transition INTO paid, so re-confirming an
 * already paid order never sends a second receipt.
 */

const W = 1080;
const H = 1290;
const INK = "#0a0b0d";
const MUTED = "#6b7280";
const LINE = "#e5e7eb";
const GREEN = "#10b981";
const GREEN_DEEP = "#047857";
const GOLD = "#c9a227";

export type ReceiptData = { orderNumber: string; amount: string; method: string | null; paidOn: string };

function Receipt({ data }: { data: ReceiptData }) {
  const logoW = 340;
  const logoH = Math.round((logoW * INVOICE_LOGO_H) / INVOICE_LOGO_W);
  return (
    <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: "#ffffff", color: INK, fontFamily: "Inter", fontWeight: 500 }}>
      <div style={{ display: "flex", justifyContent: "center", paddingTop: 76, position: "relative" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={INVOICE_LOGO_DATA_URI} width={logoW} height={logoH} alt={SITE.name} />
        <div
          style={{
            position: "absolute",
            right: 56,
            top: 56,
            display: "flex",
            padding: "12px 22px",
            borderRadius: 999,
            background: "#ecfdf5",
            border: "2px solid rgba(16,185,129,0.45)",
            color: GREEN_DEEP,
            fontSize: 24,
            fontWeight: 800,
            letterSpacing: 4,
          }}
        >
          PAID
        </div>
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", padding: "0 96px" }}>
        <div
          style={{
            marginTop: 40,
            width: 130,
            height: 130,
            borderRadius: 999,
            background: `linear-gradient(145deg, #34d399 0%, ${GREEN} 45%, ${GREEN_DEEP} 100%)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 16px 36px rgba(16,185,129,0.35)",
          }}
        >
          <svg width="68" height="68" viewBox="0 0 50 50">
            <path d="M13 26 L22 35 L38 17" fill="none" stroke="#ffffff" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <div style={{ display: "flex", marginTop: 34, fontSize: 30, fontWeight: 700, color: GREEN_DEEP, letterSpacing: 6 }}>
          PAYMENT RECEIVED
        </div>
        <div style={{ display: "flex", marginTop: 14, fontSize: 124, fontWeight: 800, letterSpacing: -4, lineHeight: 1 }}>
          {data.amount}
        </div>
        <div style={{ display: "flex", marginTop: 20, fontSize: 30, color: MUTED }}>
          {data.method ? `Paid via ${data.method} · ${data.paidOn}` : `Paid ${data.paidOn}`}
        </div>

        {/* Order ID — the reason this image exists; large and unmissable. */}
        <div
          style={{
            marginTop: 54,
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "34px 24px",
            borderRadius: 28,
            background: "#fafafa",
            border: `2px dashed ${LINE}`,
          }}
        >
          <div style={{ display: "flex", fontSize: 22, fontWeight: 800, color: MUTED, letterSpacing: 6 }}>ORDER ID</div>
          <div style={{ display: "flex", marginTop: 12, fontSize: 54, fontWeight: 800, letterSpacing: 1 }}>{data.orderNumber}</div>
        </div>

        <div style={{ marginTop: 40, width: "100%", display: "flex", flexDirection: "column", fontSize: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "20px 0", borderBottom: `2px solid ${LINE}` }}>
            <span style={{ color: MUTED }}>Status</span>
            <span style={{ fontWeight: 800, color: GREEN_DEEP }}>Payment confirmed</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "20px 0" }}>
            <span style={{ color: MUTED }}>Next</span>
            <span style={{ fontWeight: 800 }}>Preparing your parts to ship</span>
          </div>
        </div>

        <div style={{ marginTop: "auto", marginBottom: 44, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 800 }}>Thank you for your order</div>
          <div style={{ marginTop: 12, display: "flex", fontSize: 24, color: MUTED }}>
            Questions? Email&nbsp;<span style={{ color: INK, fontWeight: 700 }}>{CONTACT_EMAIL}</span>
          </div>
          <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 12, fontSize: 24, color: MUTED }}>
            <div style={{ width: 10, height: 10, borderRadius: 999, background: GOLD }} />
            {SITE_DOMAIN}
          </div>
        </div>
      </div>
    </div>
  );
}

type Font = { name: string; data: Buffer; weight: 500 | 700 | 800; style: "normal" };
let fontsPromise: Promise<Font[]> | null = null;
/** Inter 500/700/800 (the renderer's built-in font has no bold). Cached per
 *  instance; an empty list falls back to the built-in font rather than failing. */
function loadFonts(): Promise<Font[]> {
  fontsPromise ??= Promise.all(
    ([500, 700, 800] as const).map(async (weight) => ({
      name: "Inter",
      data: await readFile(join(process.cwd(), "public/receipt", `Inter-${weight}.ttf`)),
      weight,
      style: "normal" as const,
    })),
  ).catch((err) => {
    console.error("[paid receipt] fonts missing, using the default font:", err);
    fontsPromise = null;
    return [];
  });
  return fontsPromise;
}

/** Render the receipt PNG. Split out so it can be previewed without R2. */
export async function renderPaidReceiptPng(data: ReceiptData): Promise<Buffer> {
  const fonts = await loadFonts();
  const img = new ImageResponse(<Receipt data={data} />, { width: W, height: H, fonts: fonts.length ? fonts : undefined });
  return Buffer.from(await img.arrayBuffer());
}

function receiptData(order: { number: string; totalCents: number; rail: string | null; paidAt: Date | null }): ReceiptData {
  const railKey = order.rail ? RAIL_FROM_ENUM[order.rail] : null;
  return {
    orderNumber: order.number,
    amount: formatPrice(order.totalCents),
    method: railKey ? railLabel(railKey) : null,
    // US buyers — the date as they'd read it, in US Eastern time.
    paidOn: (order.paidAt ?? new Date()).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "America/New_York",
    }),
  };
}

/**
 * Render the receipt, post it to the buyer's chat, email a copy, then post the
 * rating card under it. Best-effort: confirming a payment must never fail
 * because the courtesy image did.
 */
export async function sendPaidReceipt(orderId: string): Promise<void> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: { number: true, email: true, sessionId: true, shipFullName: true, totalCents: true, rail: true, paidAt: true },
  });
  if (!order) return;
  const data = receiptData(order);

  let png: Buffer | null = null;
  let url: string | null = null;
  // Retried once: a cold renderer or an R2 blip is the usual cause of a miss.
  for (let attempt = 0; attempt < 2 && !url; attempt++) {
    try {
      png ??= await renderPaidReceiptPng(data);
      const { publicUrl } = await uploadObject({
        key: `receipts/paid-${order.number}-${Date.now().toString(36)}.png`,
        body: png,
        contentType: "image/png",
      });
      url = publicUrl;
    } catch (err) {
      if (attempt === 1) console.error("[paid receipt] render/upload failed:", err);
    }
  }

  if (url) {
    await postShopMessage({
      email: order.email,
      sessionId: order.sessionId,
      name: order.shipFullName,
      body: "",
      attachmentUrl: url,
      attachmentType: "image/png",
      attachmentName: `paid-${order.number}.png`,
      sender: "SYSTEM",
    }).catch((err) => console.error("[paid receipt] chat", err));
  }

  const orderUrl = `${SITE_URL}/orders/${order.number}`;
  await sendEmail({
    to: order.email,
    replyTo: CONTACT_EMAIL,
    subject: `Payment received for order ${order.number} — ${SITE.shortName}`,
    text: [
      `We received your payment of ${data.amount} for order ${order.number}${data.method ? ` (${data.method})` : ""}.`,
      "",
      "We're preparing your parts to ship. You'll get your tracking number as soon as it's on the way.",
      "",
      `View your order: ${orderUrl}`,
      "",
      `Questions? Email ${CONTACT_EMAIL} or just reply to this email.`,
      "",
      `— ${SITE.name}`,
    ].join("\n"),
    html: `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:15px;line-height:1.6;color:#111;max-width:560px">
      <h2 style="margin:0 0 4px;font-size:18px">Payment received — thank you</h2>
      <p style="margin:0 0 16px;color:#666">We received <strong style="color:#111">${data.amount}</strong> for order <strong style="color:#111">${order.number}</strong>${data.method ? ` via ${data.method}` : ""}. We're preparing your parts to ship, and you'll get your tracking number as soon as it's on the way.</p>
      ${url ? `<p style="margin:0 0 16px;text-align:center"><img src="${url}" width="360" alt="Payment receipt for order ${order.number}: ${data.amount} paid" style="display:inline-block;width:100%;max-width:360px;height:auto;border:1px solid #eee;border-radius:16px"></p>` : ""}
      <p style="margin:0 0 16px"><a href="${orderUrl}" style="display:inline-block;background:#c2182b;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600">View your order</a></p>
      <p style="margin:0 0 16px;color:#666">Questions? Email <a href="mailto:${CONTACT_EMAIL}" style="color:#c2182b">${CONTACT_EMAIL}</a> or just reply to this email.</p>
      <p style="margin:0;color:#666;font-size:13px">— ${SITE.name}<br><a href="${SITE_URL}" style="color:#c2182b">${SITE.domain}</a></p>
    </div>`,
    attachments: png ? [{ filename: `receipt-${order.number}.png`, content: png }] : undefined,
  }).catch((err) => console.error("[paid receipt] email", err));

  // Right under the receipt: the rating card. Reviews wait for owner approval.
  await sendReviewCard(orderId).catch((err) => console.error("[paid receipt] review card", err));
}
