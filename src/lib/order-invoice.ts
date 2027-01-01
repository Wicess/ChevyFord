import "server-only";
import { db } from "@/lib/db";
import { renderInvoice, type InvoiceOrder } from "@/lib/invoice";
import { buildMediaKey, uploadObject } from "@/lib/r2";
import type { InvoiceDraft } from "@/lib/invoice-draft";

/** Turn the admin's edited draft into the renderer's shape, keeping the real
 *  order's date and payment state so the image matches the order. */
export async function draftToInvoiceOrder(number: string, d: InvoiceDraft): Promise<InvoiceOrder | null> {
  const order = await db.order.findUnique({
    where: { number },
    select: { number: true, createdAt: true, paymentDetailsState: true },
  });
  if (!order) return null;
  const subtotalCents = d.lines.reduce((s, l) => s + l.unitCents * l.qty, 0);
  return {
    number: order.number,
    createdAt: order.createdAt,
    email: d.client.email,
    phone: d.client.phone || null,
    shipFullName: d.client.name || null,
    shipLine1: d.client.line1 || null,
    shipLine2: d.client.line2 || null,
    shipCity: d.client.city || null,
    shipState: d.client.state || null,
    shipPostal: d.client.postalCode || null,
    subtotalCents,
    shippingCents: d.shippingCents,
    discountCents: d.discountCents,
    taxCents: d.taxCents,
    totalCents: Math.max(0, subtotalCents + d.shippingCents + d.taxCents - d.discountCents),
    paymentDetailsState: order.paymentDetailsState,
    items: d.lines.map((l, i) => ({ id: `line-${i}`, name: l.name, sku: null, quantity: l.qty, priceCents: l.unitCents })),
    paymentLabel: d.paymentLabel || null,
    note: d.note || null,
  };
}

/** Render + park the PNG on R2 so a customer can load it as a chat attachment.
 *  The key carries a timestamp, so every send is a fresh, cache-safe URL. */
export async function uploadInvoicePng(inv: InvoiceOrder): Promise<{ publicUrl: string }> {
  const png = Buffer.from(await renderInvoice(inv).arrayBuffer());
  const key = buildMediaKey({ folder: "uploads", filename: `invoice-${inv.number}.png` });
  const { publicUrl } = await uploadObject({ key, body: png, contentType: "image/png" });
  return { publicUrl };
}
