import { NextResponse } from "next/server";
import { z } from "zod";
import { adminApi } from "@/lib/admin-api";
import { decodeInvoice, invoiceTotalCents } from "@/lib/invoice-doc";
import { uploadInvoiceDocPng } from "@/lib/invoice-doc-render";
import { buildManualInvoiceEmail, sendEmail } from "@/lib/email";
import { postShopMessage } from "@/lib/chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ d: z.string().min(1).max(60_000), channel: z.enum(["email", "chat"]) });

/**
 * Deliver a standalone invoice: email (inline + attached) or the client's site
 * chat (found by email; a thread is opened if they have none). Rendered once,
 * uploaded to R2 — the client gets exactly the admin's preview.
 */
export async function POST(req: Request) {
  const gate = await adminApi("/admin/invoices");
  if (gate instanceof NextResponse) return gate;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  const data = parsed.success ? decodeInvoice(parsed.data.d) : null;
  if (!parsed.success || !data) return NextResponse.json({ ok: false, error: "Invalid invoice data" }, { status: 400 });
  const email = data.client.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ ok: false, error: "Add the client's email address first." }, { status: 422 });
  }
  if (data.lines.length === 0) return NextResponse.json({ ok: false, error: "Add at least one item." }, { status: 422 });

  let up: { publicUrl: string; png: Buffer };
  try {
    up = await uploadInvoiceDocPng(data, `manual-${data.orderNumber}`);
  } catch (err) {
    return NextResponse.json({ ok: false, error: `Could not render the invoice: ${(err as Error).message}` }, { status: 500 });
  }

  if (parsed.data.channel === "email") {
    const t = buildManualInvoiceEmail({
      number: data.orderNumber,
      customer: data.client.name,
      totalCents: invoiceTotalCents(data),
      imageUrl: up.publicUrl,
      dueDate: data.dueDate,
    });
    const res = await sendEmail({
      to: email,
      subject: t.subject,
      html: t.html,
      text: t.text,
      attachments: [{ filename: `AMP-invoice-${data.orderNumber}.png`, content: up.png }],
    });
    if (!res.sent) {
      return NextResponse.json({ ok: false, error: "Email didn't send — check the Brevo settings." }, { status: 502 });
    }
    return NextResponse.json({ ok: true, url: up.publicUrl });
  }

  try {
    await postShopMessage({
      email,
      name: data.client.name || null,
      body: `Invoice ${data.orderNumber}`,
      attachmentUrl: up.publicUrl,
      attachmentType: "image/png",
      attachmentName: `invoice-${data.orderNumber}.png`,
      sender: "SYSTEM",
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Couldn't post the invoice to the chat. Nothing was sent — try again." }, { status: 502 });
  }
  await postShopMessage({
    email,
    body: "Here's your invoice. Please check every detail — your name, address, the parts and quantities, and the total. If it all looks right, reply with a 👍. If anything needs changing, tell us here and we'll fix it before you pay.",
    sender: "SYSTEM",
  }).catch(() => {});
  return NextResponse.json({ ok: true, url: up.publicUrl });
}
