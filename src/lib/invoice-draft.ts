/**
 * The admin "Edit order & invoice" draft — client-safe (no server imports), so
 * the builder can encode it into a preview URL and the routes can decode it.
 * base64url(JSON) keeps it a single query param for window.open previews.
 */
export type InvoiceDraft = {
  orderNumber: string;
  client: {
    name: string;
    email: string;
    phone: string;
    line1: string;
    line2: string;
    city: string;
    state: string;
    postalCode: string;
  };
  lines: { name: string; qty: number; unitCents: number }[];
  shippingCents: number;
  discountCents: number;
  taxCents: number;
  paymentLabel: string;
  note: string;
};

function toB64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(s: string): string {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeInvoiceDraft(d: InvoiceDraft): string {
  return toB64Url(JSON.stringify(d));
}

const int = (v: unknown, max = 100_000_000) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;
};
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Decode + sanitize; null when the payload is not a draft. */
export function decodeInvoiceDraft(encoded: string): InvoiceDraft | null {
  try {
    const raw = JSON.parse(fromB64Url(encoded)) as Record<string, unknown>;
    const c = (raw.client ?? {}) as Record<string, unknown>;
    const lines = Array.isArray(raw.lines) ? raw.lines.slice(0, 100) : [];
    return {
      orderNumber: str(raw.orderNumber, 40),
      client: {
        name: str(c.name, 120),
        email: str(c.email, 200),
        phone: str(c.phone, 30),
        line1: str(c.line1),
        line2: str(c.line2),
        city: str(c.city, 80),
        state: str(c.state, 40),
        postalCode: str(c.postalCode, 20),
      },
      lines: lines
        .map((l) => l as Record<string, unknown>)
        .map((l) => ({ name: str(l.name), qty: int(l.qty, 100000), unitCents: int(l.unitCents) }))
        .filter((l) => l.name),
      shippingCents: int(raw.shippingCents),
      discountCents: int(raw.discountCents),
      taxCents: int(raw.taxCents),
      paymentLabel: str(raw.paymentLabel, 120),
      note: str(raw.note, 200),
    };
  } catch {
    return null;
  }
}
