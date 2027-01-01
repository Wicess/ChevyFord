import "server-only";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { SITE, SITE_URL } from "@/lib/constants";
import { fetchBrevoEvents, latestStatusByEmail } from "@/lib/brevo-events";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export type BlastContent = {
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
  campaignTag?: string | null;
};

/** The featured part, when a blast has one — its photo heads the email. */
export type BlastPart = { name: string; slug: string; imageUrl: string | null };

/** A shift is sent inside one request, so it has to finish within the function
 *  time limit — and Brevo's plan caps daily sends around this size anyway. */
export const MAX_SHIFT = 150;

const INK = "#0a0b0d";
const TORCH = "#c8102e";
const MUTED = "#6b7280";
const LINE = "#e5e7eb";

function absolute(url: string | null | undefined, fallback: string): string {
  const u = (url ?? "").trim();
  if (/^https?:\/\//i.test(u)) return u;
  return `${SITE_URL}${u.startsWith("/") ? u : fallback}`;
}

/** UTM-tag links into our own site so a click shows up in the campaign
 *  attribution panel; external links are left alone. */
function tagged(url: string, campaign: string | null | undefined): string {
  if (!campaign || !url.startsWith(SITE_URL)) return url;
  const u = new URL(url);
  u.searchParams.set("utm_source", "newsletter");
  u.searchParams.set("utm_medium", "email");
  u.searchParams.set("utm_campaign", campaign);
  return u.toString();
}

/** Compact, bulletproof (table + inline styles) marketing email. */
export function renderBlastHtml(b: BlastContent, recipientEmail: string, part?: BlastPart | null): string {
  const cta = tagged(absolute(b.ctaUrl, part ? `/parts/${part.slug}` : "/parts"), b.campaignTag);
  const unsub = `${SITE_URL}/unsubscribe?email=${encodeURIComponent(recipientEmail)}`;
  // Blank line = new paragraph; single newline = line break.
  const bodyHtml = b.body
    .trim()
    .split(/\n\s*\n/)
    .map((p) => `<p style="margin:14px 0 0;font-size:15px;line-height:1.6;color:#374151">${esc(p).replace(/\n/g, "<br/>")}</p>`)
    .join("");
  const priceBlock =
    b.priceText || b.compareAtText
      ? `<p style="margin:16px 0 0;font-size:22px;font-weight:800;color:${INK}">${b.priceText ? esc(b.priceText) : ""}${
          b.compareAtText ? ` <span style="font-size:14px;font-weight:400;color:${MUTED};text-decoration:line-through">${esc(b.compareAtText)}</span>` : ""
        }</p>`
      : "";
  const image = part?.imageUrl
    ? `<tr><td style="padding:0"><a href="${cta}"><img src="${esc(part.imageUrl)}" alt="${esc(part.name)}" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0"/></a></td></tr>`
    : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;background:#eceef2;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
${b.preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(b.preheader)}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eceef2"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:14px;overflow:hidden;border:1px solid ${LINE}">
<tr><td style="background:${INK};padding:20px 28px"><span style="color:#fff;font-weight:800;letter-spacing:.04em;font-size:16px">${esc(SITE.name)}</span></td></tr>
<tr><td style="height:4px;background:${TORCH}"></td></tr>
${b.urgency ? `<tr><td style="background:#111318;padding:10px 28px;text-align:center;font-size:12px;font-weight:700;letter-spacing:.06em;color:#fff">${esc(b.urgency)}</td></tr>` : ""}
${image}
<tr><td style="padding:28px">
${b.eyebrow ? `<p style="margin:0 0 8px;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:${TORCH};font-weight:700">${esc(b.eyebrow)}</p>` : ""}
<h1 style="margin:0;font-size:26px;line-height:1.2;color:${INK}">${esc(b.heading)}</h1>
${bodyHtml}
${priceBlock}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 0"><tr><td style="border-radius:999px;background:${TORCH}">
<a href="${cta}" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:700;color:#fff;text-decoration:none">${esc(b.ctaLabel)}</a>
</td></tr></table>
</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid ${LINE};font-size:12px;color:${MUTED}">
${esc(SITE.name)} · Corvette &amp; Ford parts · Ships to all 50 states
${b.showUnsubscribe ? `<br/><a href="${unsub}" style="color:${MUTED};text-decoration:underline">Unsubscribe</a>` : ""}
</td></tr>
</table></td></tr></table></body></html>`;
}

export async function loadBlastPart(partId: string | null | undefined): Promise<BlastPart | null> {
  if (!partId) return null;
  const p = await db.part.findUnique({
    where: { id: partId },
    select: { name: true, slug: true, images: { orderBy: { position: "asc" }, take: 1, select: { url: true } } },
  });
  return p ? { name: p.name, slug: p.slug, imageUrl: p.images[0]?.url ?? null } : null;
}

/** Send one email and record the attempt (idempotent per blast + address). */
async function deliver(blast: BlastContent & { id: string }, part: BlastPart | null, email: string): Promise<boolean> {
  let ok = false;
  let error: string | null = null;
  try {
    const res = await sendEmail({
      to: email,
      subject: blast.subject,
      html: renderBlastHtml(blast, email, part),
      text: `${blast.heading}\n\n${blast.body}`,
    });
    ok = res.sent;
    if (!ok) error = "not sent (Brevo not configured or refused)";
  } catch (e) {
    error = (e as Error).message?.slice(0, 200) ?? "send error";
  }
  await db.emailBlastRecipient.upsert({
    where: { blastId_email: { blastId: blast.id, email } },
    create: { blastId: blast.id, email, status: ok ? "sent" : "failed", error },
    update: { status: ok ? "sent" : "failed", error, sentAt: new Date() },
  });
  return ok;
}

export type ShiftResult = { sent: number; failed: number; remaining: number; done: boolean; total: number };

/**
 * Send the next shift of a blast: the next `shiftSize` active subscribers not
 * yet covered, MOST RECENT FIRST (newest sign-ups are the warmest and likeliest
 * to open). Failed attempts are retried by the next shift instead of counting
 * as covered. Flips status to "complete" once everyone has it. Safe when Brevo
 * is unconfigured — sends are recorded as failed and nothing throws.
 */
export async function sendBlastShift(blastId: string): Promise<ShiftResult> {
  const blast = await db.emailBlast.findUnique({ where: { id: blastId } });
  if (!blast) return { sent: 0, failed: 0, remaining: 0, done: true, total: 0 };

  const [subs, covered] = await Promise.all([
    db.newsletterSubscriber.findMany({ where: { active: true }, select: { email: true }, orderBy: { createdAt: "desc" } }),
    db.emailBlastRecipient.findMany({ where: { blastId, status: { not: "failed" } }, select: { email: true } }),
  ]);
  const total = subs.length;
  const coveredSet = new Set(covered.map((r) => r.email.toLowerCase()));
  const todo = subs.map((s) => s.email).filter((e) => !coveredSet.has(e.toLowerCase()));
  const batch = todo.slice(0, Math.min(blast.shiftSize, MAX_SHIFT));

  if (batch.length === 0) {
    await db.emailBlast.update({ where: { id: blastId }, data: { status: "complete" } });
    return { sent: 0, failed: 0, remaining: 0, done: true, total };
  }

  const part = await loadBlastPart(blast.partId);
  let sent = 0;
  let failed = 0;
  for (const email of batch) {
    if (await deliver(blast, part, email)) sent++;
    else failed++;
  }

  const remaining = Math.max(0, todo.length - sent);
  const done = remaining === 0;
  if (done) await db.emailBlast.update({ where: { id: blastId }, data: { status: "complete" } });
  return { sent, failed, remaining, done, total };
}

/** Send a blast to hand-picked addresses — only ones that are still active
 *  subscribers, so an unsubscribed address is never mailed. */
export async function sendBlastToEmails(blastId: string, emails: string[]): Promise<ShiftResult> {
  const blast = await db.emailBlast.findUnique({ where: { id: blastId } });
  if (!blast) return { sent: 0, failed: 0, remaining: 0, done: true, total: 0 };
  const wanted = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))].slice(0, MAX_SHIFT);
  const active = await db.newsletterSubscriber.findMany({
    where: { active: true, email: { in: wanted, mode: "insensitive" } },
    select: { email: true },
  });
  const part = await loadBlastPart(blast.partId);
  let sent = 0;
  let failed = 0;
  for (const { email } of active) {
    if (await deliver(blast, part, email)) sent++;
    else failed++;
  }
  return { sent, failed, remaining: 0, done: true, total: active.length };
}

export type BlastProgress = {
  totalMailable: number;
  sent: number;
  remaining: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  failed: number;
};

/** Progress for every listed blast in two grouped queries (not one per blast). */
export async function blastProgressFor(blastIds: string[]): Promise<Map<string, BlastProgress>> {
  const [totalMailable, rows] = await Promise.all([
    db.newsletterSubscriber.count({ where: { active: true } }),
    blastIds.length
      ? db.emailBlastRecipient.groupBy({
          by: ["blastId", "status"],
          where: { blastId: { in: blastIds } },
          _count: { _all: true },
        })
      : Promise.resolve([] as { blastId: string; status: string; _count: { _all: number } }[]),
  ]);
  const out = new Map<string, BlastProgress>();
  for (const id of blastIds) {
    out.set(id, { totalMailable, sent: 0, remaining: totalMailable, delivered: 0, opened: 0, clicked: 0, bounced: 0, failed: 0 });
  }
  for (const r of rows) {
    const p = out.get(r.blastId);
    if (!p) continue;
    const n = r._count._all;
    if (r.status === "failed") {
      p.failed += n;
      continue;
    }
    p.sent += n;
    // A click implies an open implies delivery — count each in every bucket it proves.
    if (r.status === "clicked") p.clicked += n;
    if (r.status === "clicked" || r.status === "opened") p.opened += n;
    if (r.status === "clicked" || r.status === "opened" || r.status === "delivered") p.delivered += n;
    if (r.status === "bounced" || r.status === "blocked") p.bounced += n;
  }
  for (const p of out.values()) p.remaining = Math.max(0, p.totalMailable - p.sent);
  return out;
}

/**
 * "Verify delivery": read Brevo's event log since the blast started and stamp
 * each recipient with what actually happened — sent is not delivered. Matches
 * on address + the blast's subject, so other mail to the same person doesn't
 * count. Grouped writes (one updateMany per outcome).
 */
export async function verifyBlastDelivery(blastId: string): Promise<{ ok: boolean; error?: string; matched: number }> {
  const blast = await db.emailBlast.findUnique({ where: { id: blastId }, select: { subject: true, createdAt: true } });
  if (!blast) return { ok: false, error: "Campaign not found", matched: 0 };
  const days = (Date.now() - blast.createdAt.getTime()) / 86_400_000 + 1;
  const events = await fetchBrevoEvents(days);
  if (!events) {
    return { ok: false, error: process.env.BREVO_API_KEY ? "Couldn't read Brevo's event log" : "Brevo isn't configured", matched: 0 };
  }

  const latest = latestStatusByEmail(events.filter((e) => (e.subject ?? "") === blast.subject));
  const toRecipient: Record<string, string> = {
    received: "delivered",
    opened: "opened",
    clicked: "clicked",
    bounced: "bounced",
    suppressed: "blocked",
    complained: "blocked",
  };
  const recipients = await db.emailBlastRecipient.findMany({
    where: { blastId, status: { not: "failed" } },
    select: { id: true, email: true },
  });
  const buckets = new Map<string, string[]>();
  for (const r of recipients) {
    const status = toRecipient[latest.get(r.email.toLowerCase()) ?? ""];
    if (!status) continue;
    const ids = buckets.get(status) ?? [];
    ids.push(r.id);
    buckets.set(status, ids);
  }
  let matched = 0;
  for (const [status, ids] of buckets) {
    await db.emailBlastRecipient.updateMany({ where: { id: { in: ids } }, data: { status } });
    matched += ids.length;
  }
  return { ok: true, matched };
}
