import "server-only";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { SITE, SITE_URL } from "@/lib/constants";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

type BlastRow = {
  subject: string;
  preheader: string | null;
  eyebrow: string | null;
  heading: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string | null;
  priceText: string | null;
  compareAtText: string | null;
  urgency: string | null;
  showUnsubscribe: boolean;
};

const INK = "#0a0b0d";
const TORCH = "#c8102e";
const MUTED = "#6b7280";
const LINE = "#e5e7eb";

/** Compact, bulletproof (table + inline styles) marketing email. */
export function renderBlastHtml(b: BlastRow, recipientEmail: string): string {
  const cta = b.ctaUrl && b.ctaUrl.startsWith("http") ? b.ctaUrl : `${SITE_URL}${b.ctaUrl?.startsWith("/") ? b.ctaUrl : "/parts"}`;
  const unsub = `${SITE_URL}/unsubscribe?email=${encodeURIComponent(recipientEmail)}`;
  const bodyHtml = esc(b.body).replace(/\n/g, "<br/>");
  const priceBlock =
    b.priceText || b.compareAtText
      ? `<p style="margin:14px 0 0;font-size:20px;font-weight:700;color:${INK}">${b.priceText ? esc(b.priceText) : ""}${
          b.compareAtText ? ` <span style="font-size:14px;font-weight:400;color:${MUTED};text-decoration:line-through">${esc(b.compareAtText)}</span>` : ""
        }</p>`
      : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;background:#eceef2;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
${b.preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(b.preheader)}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eceef2"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:14px;overflow:hidden;border:1px solid ${LINE}">
<tr><td style="background:${INK};padding:20px 28px"><span style="color:#fff;font-weight:800;letter-spacing:.04em;font-size:16px">${esc(SITE.name)}</span></td></tr>
<tr><td style="height:4px;background:${TORCH}"></td></tr>
<tr><td style="padding:28px">
${b.eyebrow ? `<p style="margin:0 0 8px;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:${TORCH};font-weight:700">${esc(b.eyebrow)}</p>` : ""}
<h1 style="margin:0;font-size:26px;line-height:1.2;color:${INK}">${esc(b.heading)}</h1>
<p style="margin:14px 0 0;font-size:15px;line-height:1.6;color:#374151">${bodyHtml}</p>
${priceBlock}
${b.urgency ? `<p style="margin:14px 0 0;font-size:13px;font-weight:600;color:${TORCH}">${esc(b.urgency)}</p>` : ""}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 0"><tr><td style="border-radius:999px;background:${TORCH}">
<a href="${cta}" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:700;color:#fff;text-decoration:none">${esc(b.ctaLabel)}</a>
</td></tr></table>
</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid ${LINE};font-size:12px;color:${MUTED}">
${esc(SITE.name)} · Chevrolet &amp; Ford parts · Ships to all 50 states
${b.showUnsubscribe ? `<br/><a href="${unsub}" style="color:${MUTED};text-decoration:underline">Unsubscribe</a>` : ""}
</td></tr>
</table></td></tr></table></body></html>`;
}

export type ShiftResult = { sent: number; failed: number; remaining: number; done: boolean; total: number };

/**
 * Send the next shift of a blast: the next `shiftSize` active subscribers not
 * already in EmailBlastRecipient. Records each attempt (idempotent via the
 * unique [blastId,email]) and flips status to "complete" when everyone is
 * covered. Safe when Brevo is unconfigured — sends are recorded as failed and
 * nothing throws.
 */
export async function sendBlastShift(blastId: string): Promise<ShiftResult> {
  const blast = await db.emailBlast.findUnique({ where: { id: blastId } });
  if (!blast) return { sent: 0, failed: 0, remaining: 0, done: true, total: 0 };

  const [subs, sentRows] = await Promise.all([
    db.newsletterSubscriber.findMany({ where: { active: true }, select: { email: true }, orderBy: { createdAt: "asc" } }),
    db.emailBlastRecipient.findMany({ where: { blastId }, select: { email: true } }),
  ]);
  const total = subs.length;
  const sentSet = new Set(sentRows.map((r) => r.email.toLowerCase()));
  const pending = subs.map((s) => s.email).filter((e) => !sentSet.has(e.toLowerCase())).slice(0, blast.shiftSize);

  if (pending.length === 0) {
    await db.emailBlast.update({ where: { id: blastId }, data: { status: "complete" } });
    return { sent: 0, failed: 0, remaining: 0, done: true, total };
  }

  let sent = 0;
  let failed = 0;
  for (const email of pending) {
    const html = renderBlastHtml(blast, email);
    let ok = false;
    let error: string | null = null;
    try {
      const res = await sendEmail({ to: email, subject: blast.subject, html, text: blast.heading + "\n\n" + blast.body });
      ok = res.sent;
      if (!ok) error = "not sent (Brevo not configured or refused)";
    } catch (e) {
      error = (e as Error).message?.slice(0, 200) ?? "send error";
    }
    // Idempotent: a retried shift won't double-insert the same recipient.
    await db.emailBlastRecipient.upsert({
      where: { blastId_email: { blastId, email } },
      create: { blastId, email, status: ok ? "sent" : "failed", error },
      update: { status: ok ? "sent" : "failed", error },
    });
    if (ok) sent++;
    else failed++;
  }

  const remaining = Math.max(0, total - sentSet.size - pending.length);
  if (remaining === 0) await db.emailBlast.update({ where: { id: blastId }, data: { status: "complete" } });
  return { sent, failed, remaining, done: remaining === 0, total };
}

/** For the admin list: how many recipients a blast has covered so far. */
export async function blastProgress(blastId: string): Promise<{ covered: number; total: number }> {
  const [covered, total] = await Promise.all([
    db.emailBlastRecipient.count({ where: { blastId } }),
    db.newsletterSubscriber.count({ where: { active: true } }),
  ]);
  return { covered, total };
}
