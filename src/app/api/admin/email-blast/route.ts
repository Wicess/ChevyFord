import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { loadBlastPart, MAX_SHIFT, renderBlastHtml, sendBlastShift, sendBlastToEmails } from "@/lib/email-blast";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// A first shift of up to MAX_SHIFT sends runs inside this request.
export const maxDuration = 60;

const opt = z
  .string()
  .max(500)
  .optional()
  .transform((v) => (v ?? "").trim() || null);

const schema = z.object({
  action: z.enum(["preview", "test", "create"]),
  subject: z.string().trim().max(200).default(""),
  preheader: opt,
  eyebrow: opt,
  heading: z.string().trim().max(200).default(""),
  body: z.string().trim().max(5000).default(""),
  ctaLabel: z.string().trim().max(40).default("Shop Now"),
  ctaUrl: opt,
  priceText: opt,
  compareAtText: opt,
  urgency: opt,
  showUnsubscribe: z.boolean().default(true),
  partId: opt,
  shiftSize: z.number().int().min(1).max(MAX_SHIFT).default(100),
  recipientMode: z.enum(["shift", "selected"]).default("shift"),
  emails: z.array(z.string().email()).max(MAX_SHIFT).default([]),
});

/**
 * POST /api/admin/email-blast — the composer's three buttons:
 *   preview → rendered HTML for the live preview (no send, no DB write)
 *   test    → one copy to the signed-in admin
 *   create  → save the campaign and send the first shift (or the hand-picked list)
 */
export async function POST(req: Request) {
  const admin = await requirePath("/admin/email-blast");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Check the campaign fields." }, { status: 400 });
  const d = parsed.data;
  if (!d.subject || !d.heading || !d.body) {
    return NextResponse.json({ ok: false, error: "Add a subject, headline and body first." }, { status: 400 });
  }

  const content = {
    subject: d.subject,
    preheader: d.preheader,
    eyebrow: d.eyebrow,
    heading: d.heading,
    body: d.body,
    ctaLabel: d.ctaLabel || "Shop Now",
    ctaUrl: d.ctaUrl,
    priceText: d.priceText,
    compareAtText: d.compareAtText,
    urgency: d.urgency,
    showUnsubscribe: d.showUnsubscribe,
  };

  if (d.action === "preview" || d.action === "test") {
    const part = await loadBlastPart(d.partId);
    const to = d.action === "test" ? admin.email : "you@example.com";
    const html = renderBlastHtml({ ...content, campaignTag: "preview" }, to, part);
    if (d.action === "preview") return NextResponse.json({ ok: true, html });
    if (!admin.email) return NextResponse.json({ ok: false, error: "Your login has no email to send the test to." }, { status: 400 });
    const res = await sendEmail({ to: admin.email, subject: `[Test] ${content.subject}`, html, text: `${content.heading}\n\n${content.body}` });
    if (!res.sent) return NextResponse.json({ ok: false, error: "Brevo didn't accept the test — check BREVO_API_KEY and the sender." }, { status: 502 });
    return NextResponse.json({ ok: true, to: admin.email });
  }

  if (d.recipientMode === "selected" && d.emails.length === 0) {
    return NextResponse.json({ ok: false, error: "Choose at least one recipient." }, { status: 400 });
  }
  const blast = await db.emailBlast.create({
    data: {
      ...content,
      partId: d.partId,
      shiftSize: d.shiftSize,
      campaignTag: `blast-${Date.now().toString(36)}`,
    },
    select: { id: true },
  });
  const shift = d.recipientMode === "selected" ? await sendBlastToEmails(blast.id, d.emails) : await sendBlastShift(blast.id);
  return NextResponse.json({ ok: true, id: blast.id, shift });
}
