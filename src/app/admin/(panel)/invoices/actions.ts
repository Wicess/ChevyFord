"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";
import { renderInvoice, type InvoiceOrder } from "@/lib/invoice";
import { sendEmail } from "@/lib/email";
import { SITE } from "@/lib/constants";

function toCents(v: unknown): number {
  const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
}

/** INV-XXXXXX from time — short, unique enough for manual invoices. */
function invoiceNumber(): string {
  return `INV-${Date.now().toString(36).toUpperCase().slice(-6)}${Math.floor(Math.random() * 36 ** 2).toString(36).toUpperCase().padStart(2, "0")}`;
}

type RawLine = { name?: string; quantity?: string; price?: string };

/** Build the InvoiceOrder-shaped payload stored on SavedInvoice.data. */
function buildPayload(fd: FormData): { payload: InvoiceOrder; clientName: string; clientEmail: string | null } {
  let lines: RawLine[] = [];
  try {
    lines = JSON.parse(String(fd.get("items") ?? "[]"));
  } catch {
    lines = [];
  }
  const items = lines
    .map((l, i) => ({
      id: `line-${i}`,
      name: String(l.name ?? "").trim(),
      sku: null as string | null,
      quantity: Math.max(1, parseInt(String(l.quantity ?? "1"), 10) || 1),
      priceCents: toCents(l.price),
    }))
    .filter((l) => l.name || l.priceCents > 0);

  const subtotalCents = items.reduce((s, l) => s + l.priceCents * l.quantity, 0);
  const shippingCents = toCents(fd.get("shippingDollars"));
  const taxCents = toCents(fd.get("taxDollars"));
  const discountCents = toCents(fd.get("discountDollars"));
  const totalCents = Math.max(0, subtotalCents + shippingCents + taxCents - discountCents);

  const clientName = String(fd.get("clientName") ?? "").trim();
  const clientEmail = String(fd.get("clientEmail") ?? "").trim() || null;

  const payload: InvoiceOrder = {
    number: invoiceNumber(),
    createdAt: new Date(),
    email: clientEmail ?? "",
    phone: null,
    shipFullName: clientName || null,
    shipLine1: String(fd.get("line1") ?? "").trim() || null,
    shipLine2: null,
    shipCity: String(fd.get("city") ?? "").trim() || null,
    shipState: String(fd.get("state") ?? "").trim() || null,
    shipPostal: String(fd.get("postal") ?? "").trim() || null,
    subtotalCents,
    shippingCents,
    discountCents,
    taxCents,
    totalCents,
    paymentDetailsState: String(fd.get("status") ?? "DETAILS_SENT"),
    items,
  };
  return { payload, clientName, clientEmail };
}

export async function saveInvoiceAction(formData: FormData) {
  await requireAdmin();
  const { payload, clientName, clientEmail } = buildPayload(formData);
  if (!clientName) redirect("/admin/invoices?error=Client+name+is+required");
  await db.savedInvoice.create({
    data: {
      number: payload.number,
      clientName,
      clientEmail,
      totalCents: payload.totalCents,
      data: payload as unknown as object,
    },
  });
  revalidatePath("/admin/invoices");
  redirect(`/admin/invoices?saved=${encodeURIComponent(payload.number)}`);
}

export async function deleteInvoiceAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  await db.savedInvoice.delete({ where: { id } });
  revalidatePath("/admin/invoices");
}

/** Email the saved invoice to the client with the rendered PNG attached. */
export async function emailInvoiceAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const inv = await db.savedInvoice.findUnique({ where: { id } });
  if (!inv) redirect("/admin/invoices?error=Invoice+not+found");
  if (!inv!.clientEmail) redirect("/admin/invoices?error=This+invoice+has+no+client+email");

  const raw = inv!.data as unknown as InvoiceOrder;
  const order: InvoiceOrder = { ...raw, createdAt: new Date(raw.createdAt) };
  const png = Buffer.from(await renderInvoice(order).arrayBuffer());

  const res = await sendEmail({
    to: inv!.clientEmail!,
    subject: `Invoice ${inv!.number} from ${SITE.name}`,
    html: `<p>Hi ${inv!.clientName},</p><p>Please find invoice <strong>${inv!.number}</strong> attached. Total due: <strong>$${(inv!.totalCents / 100).toFixed(2)}</strong>.</p><p>Thank you.<br/>${SITE.name}</p>`,
    text: `Invoice ${inv!.number} — total $${(inv!.totalCents / 100).toFixed(2)}.`,
    attachments: [{ filename: `invoice-${inv!.number}.png`, content: png }],
  });
  revalidatePath("/admin/invoices");
  redirect(
    `/admin/invoices?${res.sent ? `emailed=${encodeURIComponent(inv!.number)}` : `error=${encodeURIComponent("Email not sent (Brevo not configured or send failed)")}`}`,
  );
}
