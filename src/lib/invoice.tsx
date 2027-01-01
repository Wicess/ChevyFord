import "server-only";
import { ImageResponse } from "next/og";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import { SITE, SITE_DOMAIN } from "@/lib/constants";
import { INVOICE_LOGO_DATA_URI, INVOICE_LOGO_W, INVOICE_LOGO_H } from "@/lib/brand-logo-data";

/**
 * Branded order-invoice image (PNG) rendered with @vercel/og. It is generated
 * deterministically from the order row, so the SAME invoice can be:
 *   • attached to the customer's confirmation email,
 *   • dropped into the customer's chat thread as an image, and
 *   • downloaded from the order page / admin.
 *
 * No storage is needed — the invoice route regenerates it on demand, so this
 * works today without R2/email credentials. Keep the layout satori-safe: every
 * multi-child box sets `display:flex`, colors are hex, sizes are numbers.
 */

const INK = "#0b0c0e";
const TORCH = "#c8102e";
const PAPER = "#ffffff";
const TEXT = "#15171c";
const MUTED = "#6b7280";
const LINE = "#e5e7eb";
const SOFT = "#f6f7f9";

export type InvoiceOrder = {
  number: string;
  createdAt: Date;
  email: string;
  phone: string | null;
  shipFullName: string | null;
  shipLine1: string | null;
  shipLine2: string | null;
  shipCity: string | null;
  shipState: string | null;
  shipPostal: string | null;
  subtotalCents: number;
  shippingCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  paymentDetailsState: string;
  items: { id: string; name: string; sku: string | null; quantity: number; priceCents: number }[];
  /** Optional, from the admin invoice editor: how the buyer pays, and a short note. */
  paymentLabel?: string | null;
  note?: string | null;
};

const PAYMENT_LABEL: Record<string, { text: string; color: string }> = {
  PAID: { text: "PAID", color: "#047857" },
  PROOF_SUBMITTED: { text: "PAYMENT UNDER REVIEW", color: "#b45309" },
  DETAILS_SENT: { text: "AWAITING PAYMENT", color: "#b45309" },
  AWAITING_DETAILS: { text: "AWAITING PAYMENT", color: "#b45309" },
  REJECTED: { text: "PAYMENT REJECTED", color: TORCH },
};

/** Load exactly the fields the invoice needs. Returns null if the order is gone. */
export async function loadInvoiceOrder(number: string): Promise<InvoiceOrder | null> {
  const order = await db.order.findUnique({
    where: { number },
    select: {
      number: true,
      createdAt: true,
      email: true,
      phone: true,
      shipFullName: true,
      shipLine1: true,
      shipLine2: true,
      shipCity: true,
      shipState: true,
      shipPostal: true,
      subtotalCents: true,
      shippingCents: true,
      discountCents: true,
      taxCents: true,
      totalCents: true,
      paymentDetailsState: true,
      items: {
        select: { id: true, name: true, sku: true, quantity: true, priceCents: true },
      },
    },
  });
  return order as InvoiceOrder | null;
}

function fmtDate(d: Date): string {
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

/** Render the invoice as an ImageResponse (a Response subclass → `.arrayBuffer()`
 *  works for email attachments; returned directly from the image route). */
export function renderInvoice(order: InvoiceOrder): ImageResponse {
  const width = 820;
  const rowH = 46;
  // Fixed canvas sized to fit content closely: header + ship/status + items
  // header + rows + totals block + footer. Kept tight so short invoices don't
  // leave a large empty gap, but always ≥ natural content height so nothing is
  // clipped (the footer uses margin-top:auto to anchor to the bottom).
  const extra = (order.paymentLabel ? 24 : 0) + (order.note ? 24 : 0);
  const height = 130 + 150 + 60 + order.items.length * rowH + 190 + 110 + extra;

  const pay = PAYMENT_LABEL[order.paymentDetailsState] ?? PAYMENT_LABEL.AWAITING_DETAILS;
  const shipLines = [
    order.shipFullName,
    order.shipLine1,
    order.shipLine2,
    [order.shipCity, order.shipState, order.shipPostal].filter(Boolean).join(", "),
  ].filter((l): l is string => Boolean(l && l.trim()));

  return new ImageResponse(
    (
      <div
        style={{
          width,
          height,
          display: "flex",
          flexDirection: "column",
          backgroundColor: PAPER,
          color: TEXT,
          fontFamily: "sans-serif",
        }}
      >
        {/* Header band */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            backgroundColor: INK,
            color: "#ffffff",
            padding: "32px 40px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={INVOICE_LOGO_DATA_URI}
              width={248}
              height={Math.round((248 / INVOICE_LOGO_W) * INVOICE_LOGO_H)}
              alt={SITE.name}
              style={{ display: "flex" }}
            />
            <div style={{ display: "flex", fontSize: 14, color: "#9aa0ac", marginTop: 10 }}>
              {SITE_DOMAIN}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <div style={{ display: "flex", fontSize: 26, fontWeight: 700, letterSpacing: 2 }}>
              INVOICE
            </div>
            <div style={{ display: "flex", fontSize: 16, color: "#d8dbe0", marginTop: 10 }}>
              {order.number}
            </div>
            <div style={{ display: "flex", fontSize: 14, color: "#9aa0ac", marginTop: 4 }}>
              {fmtDate(order.createdAt)}
            </div>
          </div>
        </div>

        {/* Bill-to + status */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            padding: "28px 40px 8px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 420 }}>
            <div style={{ display: "flex", fontSize: 12, color: MUTED, letterSpacing: 1, marginBottom: 8 }}>
              SHIP TO
            </div>
            {shipLines.length > 0 ? (
              shipLines.map((l, i) => (
                <div key={i} style={{ display: "flex", fontSize: 15, marginTop: 2 }}>
                  {l}
                </div>
              ))
            ) : (
              <div style={{ display: "flex", fontSize: 15 }}>{order.email}</div>
            )}
            <div style={{ display: "flex", fontSize: 14, color: MUTED, marginTop: 8 }}>
              {order.email}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <div style={{ display: "flex", fontSize: 12, color: MUTED, letterSpacing: 1, marginBottom: 8 }}>
              STATUS
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 15,
                fontWeight: 700,
                color: pay.color,
                border: `2px solid ${pay.color}`,
                borderRadius: 6,
                padding: "6px 12px",
              }}
            >
              {pay.text}
            </div>
          </div>
        </div>

        {/* Items header */}
        <div
          style={{
            display: "flex",
            margin: "20px 40px 0",
            padding: "10px 16px",
            backgroundColor: SOFT,
            borderRadius: 6,
            fontSize: 12,
            color: MUTED,
            letterSpacing: 1,
          }}
        >
          <div style={{ display: "flex", flex: 1 }}>ITEM</div>
          <div style={{ display: "flex", width: 60, justifyContent: "center" }}>QTY</div>
          <div style={{ display: "flex", width: 120, justifyContent: "flex-end" }}>AMOUNT</div>
        </div>

        {/* Items */}
        <div style={{ display: "flex", flexDirection: "column", padding: "0 40px" }}>
          {order.items.map((it) => (
            <div
              key={it.id}
              style={{
                display: "flex",
                alignItems: "center",
                height: rowH,
                borderBottom: `1px solid ${LINE}`,
                fontSize: 15,
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", flex: 1, paddingRight: 12 }}>
                <div style={{ display: "flex" }}>{it.name}</div>
                {it.sku ? (
                  <div style={{ display: "flex", fontSize: 12, color: MUTED, marginTop: 2 }}>
                    {it.sku}
                  </div>
                ) : null}
              </div>
              <div style={{ display: "flex", width: 60, justifyContent: "center", color: MUTED }}>
                {it.quantity}
              </div>
              <div style={{ display: "flex", width: 120, justifyContent: "flex-end", fontWeight: 600 }}>
                {formatPrice(it.priceCents * it.quantity)}
              </div>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div style={{ display: "flex", justifyContent: "flex-end", padding: "20px 40px 0" }}>
          <div style={{ display: "flex", flexDirection: "column", width: 320 }}>
            <TotalRow label="Subtotal" value={formatPrice(order.subtotalCents)} />
            {order.discountCents > 0 ? (
              <TotalRow label="Discount" value={`−${formatPrice(order.discountCents)}`} />
            ) : null}
            <TotalRow
              label="Shipping"
              value={order.shippingCents === 0 ? "Free" : formatPrice(order.shippingCents)}
            />
            {order.taxCents > 0 ? (
              <TotalRow label="Tax" value={formatPrice(order.taxCents)} />
            ) : null}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: 10,
                paddingTop: 14,
                borderTop: `2px solid ${INK}`,
                fontSize: 22,
                fontWeight: 700,
              }}
            >
              <div style={{ display: "flex" }}>Total</div>
              <div style={{ display: "flex" }}>{formatPrice(order.totalCents)}</div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: "auto",
            padding: "20px 40px 28px",
            borderTop: `1px solid ${LINE}`,
          }}
        >
          {order.paymentLabel ? (
            <div style={{ display: "flex", fontSize: 13, color: TEXT, marginBottom: 6 }}>
              Payment method: {order.paymentLabel}
            </div>
          ) : null}
          {order.note ? (
            <div style={{ display: "flex", fontSize: 13, color: TEXT, marginBottom: 6 }}>
              Note: {order.note}
            </div>
          ) : null}
          <div style={{ display: "flex", fontSize: 13, color: TEXT }}>
            Thank you for your order. Questions? {SITE.email}
          </div>
          <div style={{ display: "flex", fontSize: 11, color: MUTED, marginTop: 6 }}>
            {SITE.name} is an independent parts retailer, not affiliated with or endorsed by General
            Motors or Ford. Vehicle names indicate part compatibility only.
          </div>
        </div>
      </div>
    ),
    { width, height },
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, marginTop: 6 }}>
      <div style={{ display: "flex", color: MUTED }}>{label}</div>
      <div style={{ display: "flex" }}>{value}</div>
    </div>
  );
}

/** Render a PNG Buffer for email attachment. Returns null if the order is gone. */
export async function renderInvoicePngBuffer(number: string): Promise<Buffer | null> {
  const order = await loadInvoiceOrder(number);
  if (!order) return null;
  const res = renderInvoice(order);
  return Buffer.from(await res.arrayBuffer());
}
