import "server-only";
import { ImageResponse } from "next/og";
import { createHash } from "node:crypto";
import { formatPrice } from "@/lib/utils";
import { SITE, SITE_DOMAIN } from "@/lib/constants";
import { INVOICE_LOGO_DATA_URI, INVOICE_LOGO_W, INVOICE_LOGO_H } from "@/lib/brand-logo-data";
import { uploadObject } from "@/lib/r2";
import {
  encodeInvoice,
  invoiceSubtotalCents,
  invoiceTotalCents,
  type InvoiceData,
} from "@/lib/invoice-doc";

/**
 * Renders a standalone invoice (lib/invoice-doc) as a PNG in the same visual
 * language as the order invoice (lib/invoice): carbon header band with the
 * chrome logo, white paper, torch accents. Satori needs the canvas height up
 * front, so it is estimated from the wrapped content (chars-per-line for the
 * text blocks) with a little slack; the footer is pinned with margin-top:auto.
 */

const INK = "#0b0c0e";
const TORCH = "#c8102e";
const TEXT = "#15171c";
const MUTED = "#6b7280";
const LINE = "#e5e7eb";
const SOFT = "#f6f7f9";
const WIDTH = 820;

/** Rough wrapped-line count for a text block of a given pixel width/font size. */
function lines(text: string | undefined, widthPx: number, fontPx: number): number {
  if (!text) return 0;
  const perLine = Math.max(10, Math.floor(widthPx / (fontPx * 0.54)));
  return text.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / perLine)), 0);
}

function measure(d: InvoiceData): number {
  let h = 150; // header band
  const clientLines =
    (d.client.name ? 1 : 0) + lines(d.client.address, 420, 15) + (d.client.email ? 1 : 0) + (d.client.phone ? 1 : 0);
  h += 60 + Math.max(clientLines * 22, d.dueDate ? 90 : 60); // bill-to block
  h += 56; // items header
  h += d.lines.reduce((s, l) => s + Math.max(46, 20 + lines(l.name, 440, 15) * 22), 0);
  h += 40 + 30 * 3 + (d.discountNote ? 20 : 0) + 60; // totals
  if (!d.hidePayment && (d.paymentLabel || d.paymentDetails)) h += 60 + lines(d.paymentDetails, 700, 14) * 20;
  if (d.notes?.length) h += 40 + d.notes.reduce((s, n) => s + lines(n, 700, 14) * 20 + 6, 0);
  if (d.note) h += 20 + lines(d.note, 700, 14) * 20;
  h += 110; // footer
  return Math.min(8000, h + 24);
}

function Row({ label, value, color, size = 15 }: { label: string; value: string; color?: string; size?: number }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: size, marginTop: 6 }}>
      <div style={{ display: "flex", color: color ?? MUTED }}>{label}</div>
      <div style={{ display: "flex", color: color ?? TEXT }}>{value}</div>
    </div>
  );
}

export function renderInvoiceDoc(d: InvoiceData): ImageResponse {
  const subtotal = invoiceSubtotalCents(d.lines);
  const total = invoiceTotalCents(d);
  const showPayment = !d.hidePayment && Boolean(d.paymentLabel || d.paymentDetails);

  return new ImageResponse(
    (
      <div
        style={{
          width: WIDTH,
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#ffffff",
          color: TEXT,
          fontFamily: "sans-serif",
        }}
      >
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
            <div style={{ display: "flex", fontSize: 14, color: "#9aa0ac", marginTop: 10 }}>{SITE_DOMAIN}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <div style={{ display: "flex", fontSize: 26, fontWeight: 700, letterSpacing: 2 }}>INVOICE</div>
            <div style={{ display: "flex", fontSize: 12, color: "#9aa0ac", marginTop: 10, letterSpacing: 1 }}>
              {(d.numberLabel ?? "Invoice No.").toUpperCase()}
            </div>
            <div style={{ display: "flex", fontSize: 16, color: "#d8dbe0", marginTop: 2 }}>{d.orderNumber}</div>
            <div style={{ display: "flex", fontSize: 14, color: "#9aa0ac", marginTop: 4 }}>
              {d.date}
              {d.time ? ` · ${d.time}` : ""}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", padding: "28px 40px 8px" }}>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 440 }}>
            <div style={{ display: "flex", fontSize: 12, color: MUTED, letterSpacing: 1.5 }}>BILL TO</div>
            {d.client.name ? (
              <div style={{ display: "flex", fontSize: 17, fontWeight: 700, marginTop: 8 }}>{d.client.name}</div>
            ) : null}
            {d.client.address ? (
              <div style={{ display: "flex", fontSize: 15, marginTop: 4, lineHeight: 1.45 }}>{d.client.address}</div>
            ) : null}
            {d.client.email ? (
              <div style={{ display: "flex", fontSize: 14, color: MUTED, marginTop: 6 }}>{d.client.email}</div>
            ) : null}
            {d.client.phone ? (
              <div style={{ display: "flex", fontSize: 14, color: MUTED, marginTop: 2 }}>{d.client.phone}</div>
            ) : null}
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <div style={{ display: "flex", fontSize: 12, color: MUTED, letterSpacing: 1.5 }}>AMOUNT DUE</div>
            <div style={{ display: "flex", fontSize: 28, fontWeight: 700, color: TORCH, marginTop: 6 }}>
              {formatPrice(total)}
            </div>
            {d.dueDate ? (
              <div style={{ display: "flex", fontSize: 13, color: MUTED, marginTop: 6 }}>Due {d.dueDate}</div>
            ) : null}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", padding: "20px 40px 0" }}>
          <div
            style={{
              display: "flex",
              backgroundColor: SOFT,
              borderRadius: 8,
              padding: "12px 16px",
              fontSize: 12,
              color: MUTED,
              letterSpacing: 1,
            }}
          >
            <div style={{ display: "flex", flex: 1 }}>ITEM</div>
            <div style={{ display: "flex", width: 60, justifyContent: "center" }}>QTY</div>
            <div style={{ display: "flex", width: 110, justifyContent: "flex-end" }}>PRICE</div>
            <div style={{ display: "flex", width: 120, justifyContent: "flex-end" }}>AMOUNT</div>
          </div>
          {d.lines.map((l, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                minHeight: 46,
                padding: "10px 16px 10px 0",
                borderBottom: `1px solid ${LINE}`,
                fontSize: 15,
              }}
            >
              <div style={{ display: "flex", flex: 1, lineHeight: 1.4 }}>{l.name}</div>
              <div style={{ display: "flex", width: 60, justifyContent: "center", color: MUTED }}>{l.qty}</div>
              <div style={{ display: "flex", width: 110, justifyContent: "flex-end", color: MUTED }}>
                {formatPrice(l.unitCents)}
              </div>
              <div style={{ display: "flex", width: 120, justifyContent: "flex-end" }}>
                {formatPrice(l.unitCents * l.qty)}
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", padding: "20px 40px 0" }}>
          <div style={{ display: "flex", flexDirection: "column", width: 340 }}>
            <Row label="Subtotal" value={formatPrice(subtotal)} />
            {d.discountCents > 0 ? (
              <Row label={d.discountLabel || "Discount"} value={`−${formatPrice(d.discountCents)}`} color="#047857" />
            ) : null}
            {d.discountCents > 0 && d.discountNote ? (
              <div style={{ display: "flex", fontSize: 12, color: MUTED, marginTop: 2 }}>{d.discountNote}</div>
            ) : null}
            <Row
              label={d.shippingLabel || "Shipping"}
              value={d.shippingCents === 0 ? "FREE" : formatPrice(d.shippingCents)}
            />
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
              <div style={{ display: "flex" }}>Total due</div>
              <div style={{ display: "flex" }}>{formatPrice(total)}</div>
            </div>
          </div>
        </div>

        {showPayment ? (
          <div style={{ display: "flex", flexDirection: "column", margin: "24px 40px 0", padding: "14px 16px", borderLeft: `3px solid ${TORCH}`, backgroundColor: SOFT }}>
            <div style={{ display: "flex", fontSize: 12, color: MUTED, letterSpacing: 1.5 }}>PAYMENT</div>
            {d.paymentLabel ? (
              <div style={{ display: "flex", fontSize: 16, fontWeight: 700, marginTop: 4 }}>{d.paymentLabel}</div>
            ) : null}
            {d.paymentDetails ? (
              <div style={{ display: "flex", fontSize: 14, marginTop: 4, fontFamily: "monospace" }}>{d.paymentDetails}</div>
            ) : null}
          </div>
        ) : null}

        {d.notes?.length ? (
          <div style={{ display: "flex", flexDirection: "column", padding: "20px 40px 0" }}>
            <div style={{ display: "flex", fontSize: 12, color: MUTED, letterSpacing: 1.5 }}>NOTES</div>
            {d.notes.map((n, i) => (
              <div key={i} style={{ display: "flex", fontSize: 14, marginTop: 6, lineHeight: 1.4 }}>
                • {n}
              </div>
            ))}
          </div>
        ) : null}
        {d.note ? (
          <div style={{ display: "flex", fontSize: 14, padding: "14px 40px 0", lineHeight: 1.4 }}>{d.note}</div>
        ) : null}

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: "auto",
            padding: "20px 40px 28px",
            borderTop: `1px solid ${LINE}`,
          }}
        >
          <div style={{ display: "flex", fontSize: 13, color: TEXT }}>
            Thank you for your business. Questions? {SITE.email}
          </div>
          <div style={{ display: "flex", fontSize: 11, color: MUTED, marginTop: 6 }}>
            {SITE.name} is an independent parts retailer, not affiliated with or endorsed by General Motors or
            Ford. Vehicle names indicate part compatibility only.
          </div>
        </div>
      </div>
    ),
    { width: WIDTH, height: measure(d) },
  );
}

export async function renderInvoiceDocPng(d: InvoiceData): Promise<Buffer> {
  return Buffer.from(await renderInvoiceDoc(d).arrayBuffer());
}

/** Render + park on R2. The key hashes the content, so an edited invoice is a
 *  new object and no cache ever serves a stale version. */
export async function uploadInvoiceDocPng(d: InvoiceData, prefix: string): Promise<{ publicUrl: string; png: Buffer }> {
  const png = await renderInvoiceDocPng(d);
  const hash = createHash("sha1").update(encodeInvoice(d)).digest("hex").slice(0, 12);
  const safe = prefix.replace(/[^a-zA-Z0-9-]/g, "-").slice(0, 80);
  const { publicUrl } = await uploadObject({ key: `invoices/${safe}-${hash}.png`, body: png, contentType: "image/png" });
  return { publicUrl, png };
}

/** A download Response named after the invoice number. */
export function invoiceDownload(img: ImageResponse, number: string): Response {
  const file = `AMP-invoice-${number.replace(/[^a-zA-Z0-9-]/g, "-")}.png`;
  return new Response(img.body, {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="${file}"`,
      "Cache-Control": "no-store",
    },
  });
}
