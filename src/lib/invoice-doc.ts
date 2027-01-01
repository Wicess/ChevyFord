/**
 * Standalone invoice document (/admin/invoices) — a quote or bill for a client
 * who isn't going through checkout. Client-safe: the builder encodes it into a
 * preview URL, the routes decode + bound it before rendering. It is a document
 * only and never creates or changes an order.
 */

export type InvoiceLine = { name: string; qty: number; unitCents: number };

export type InvoiceData = {
  orderNumber: string;
  date: string; // display string, e.g. "August 5, 2026"
  client: { name: string; email: string; phone: string; address: string };
  lines: InvoiceLine[];
  shippingCents: number;
  discountCents: number;
  paymentLabel: string;
  note: string;
  /** Leave the PAYMENT block off entirely (quotes sent before a rail is agreed). */
  hidePayment?: boolean;
  /** Override the "Shipping" row label, e.g. "Overnight shipping". */
  shippingLabel?: string;
  /** Override the "Discount" row label, e.g. "Discount (15%)". */
  discountLabel?: string;
  /** Label for the number in the header. Orders say "Order ID"; a manual
   *  invoice from /admin/invoices says "Invoice No.". */
  numberLabel?: string;
  /** Optional time, printed beside the date (e.g. "3:45 PM"). */
  time?: string;
  /** Optional due date, printed under the date. */
  dueDate?: string;
  /** Free text under the payment method — a wallet address, a handle, terms. */
  paymentDetails?: string;
  /** Small print under the discount row — why the discount was given. */
  discountNote?: string;
  /** Extra notes, one per line, printed above the footer. */
  notes?: string[];
};

const MAX_LINES = 40;
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
const cents = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(Math.max(0, Math.round(v)), 1e10) : 0;

/**
 * Coerce a decoded payload into a safe InvoiceData. The payload comes from the
 * admin's browser, so it is bounded here — field lengths, line count, money —
 * before it reaches the renderer, where an absurd value would only produce an
 * unreadable image or a canvas too tall to render.
 */
export function normalizeInvoice(raw: unknown): InvoiceData | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const c = (r.client ?? {}) as Record<string, unknown>;
  const lines = Array.isArray(r.lines) ? r.lines : [];
  const opt = (v: unknown, n: number) => clip(v, n) || undefined;
  return {
    orderNumber: clip(r.orderNumber, 60) || "—",
    date: clip(r.date, 60),
    client: {
      name: clip(c.name, 120),
      email: clip(c.email, 160),
      phone: clip(c.phone, 60),
      address: clip(c.address, 400),
    },
    lines: lines.slice(0, MAX_LINES).map((l) => {
      const x = (l ?? {}) as Record<string, unknown>;
      return {
        name: clip(x.name, 200),
        qty: Math.min(Math.max(0, Math.floor(Number(x.qty) || 0)), 100000),
        unitCents: cents(x.unitCents),
      };
    }),
    shippingCents: cents(r.shippingCents),
    discountCents: cents(r.discountCents),
    paymentLabel: clip(r.paymentLabel, 80),
    note: clip(r.note, 600),
    hidePayment: r.hidePayment === true,
    shippingLabel: opt(r.shippingLabel, 60),
    discountLabel: opt(r.discountLabel, 60),
    numberLabel: opt(r.numberLabel, 30),
    time: opt(r.time, 30),
    dueDate: opt(r.dueDate, 60),
    paymentDetails: opt(r.paymentDetails, 300),
    discountNote: opt(r.discountNote, 200),
    notes: Array.isArray(r.notes)
      ? r.notes.map((n) => clip(n, 300).trim()).filter(Boolean).slice(0, 8)
      : undefined,
  };
}

export function invoiceSubtotalCents(lines: InvoiceLine[]): number {
  return lines.reduce((s, l) => s + Math.max(0, Math.round(l.unitCents)) * Math.max(0, l.qty), 0);
}

export function invoiceTotalCents(d: InvoiceData): number {
  return Math.max(
    0,
    invoiceSubtotalCents(d.lines) + Math.max(0, d.shippingCents) - Math.max(0, d.discountCents),
  );
}

/** Unicode-safe base64 that works in both the browser (builder) and Node (route). */
export function encodeInvoice(d: InvoiceData): string {
  return btoa(encodeURIComponent(JSON.stringify(d)));
}

export function decodeInvoice(s: string): InvoiceData | null {
  try {
    return normalizeInvoice(JSON.parse(decodeURIComponent(atob(s))));
  } catch {
    return null;
  }
}
