import "server-only";
import { env } from "@/lib/env";
import { SITE, SITE_URL, SITE_DOMAIN, TRADEMARK_DISCLAIMER } from "@/lib/constants";
import { formatPrice } from "@/lib/utils";
import { loadInvoiceOrder, renderInvoicePngBuffer } from "@/lib/invoice";
import { createOrderLoginToken } from "@/lib/order-login";

/**
 * Transactional email over Brevo (Sendinblue) — its REST API, called with
 * `fetch`, so there's no SDK/dependency and nothing extra in the bundle.
 * Degrades gracefully: with no BREVO_API_KEY every send is a no-op that returns
 * `{ sent: false }`, so the whole order and contact flow runs today on
 * DATABASE_URL + AUTH_SECRET alone. The moment the key + a verified sender
 * domain are added, the same templates start delivering — nothing else changes.
 * Sends never throw into the request that triggered them (callers run them in
 * `after()` / allSettled).
 */

type Attachment = { filename: string; content: Buffer };

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";

/** Sender identity for Brevo ({name,email}). BREVO_SENDER_EMAIL may be a bare
 *  address or a "Name <email>" lockup; both parse. Must be a sender/domain
 *  verified in Brevo or delivery is rejected. */
function sender(): { name: string; email: string } {
  const raw = env.BREVO_SENDER_EMAIL ?? `orders@${SITE_DOMAIN}`;
  const m = raw.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1] || env.BREVO_SENDER_NAME || SITE.name, email: m[2].trim() };
  return { name: env.BREVO_SENDER_NAME ?? SITE.name, email: raw.trim() };
}

const REPLY_TO = env.BREVO_REPLY_TO ?? SITE.email;
const ADMIN_TO = env.ADMIN_EMAIL ?? SITE.email;

function recipients(to: string | string[]): { email: string }[] {
  return (Array.isArray(to) ? to : [to]).map((email) => ({ email }));
}

export async function sendEmail(opts: {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  attachments?: Attachment[];
  replyTo?: string;
}): Promise<{ sent: boolean }> {
  if (!env.BREVO_API_KEY) return { sent: false };
  try {
    const res = await fetch(BREVO_ENDPOINT, {
      method: "POST",
      headers: {
        "api-key": env.BREVO_API_KEY,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: sender(),
        to: recipients(opts.to),
        replyTo: { email: opts.replyTo ?? REPLY_TO },
        subject: opts.subject,
        htmlContent: opts.html,
        textContent: opts.text,
        ...(opts.attachments?.length
          ? {
              attachment: opts.attachments.map((a) => ({
                name: a.filename,
                content: a.content.toString("base64"),
              })),
            }
          : {}),
      }),
    });
    // best-effort; on failure the owner still has ntfy/Telegram alerts + inbox.
    return { sent: res.ok };
  } catch {
    return { sent: false };
  }
}

// ── Branded HTML shell ────────────────────────────────────────────────────────

const INK = "#0b0c0e";
const TORCH = "#c8102e";
const MUTED = "#6b7280";
const LINE = "#e5e7eb";

function layout(opts: { title: string; preheader: string; body: string }): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(
    opts.title,
  )}</title></head>
<body style="margin:0;background:#f4f5f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#15171c;">
<span style="display:none!important;opacity:0;color:#f4f5f7;height:0;overflow:hidden;">${escapeHtml(
    opts.preheader,
  )}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:24px 0;"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:94%;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid ${LINE};">
<tr><td style="background:${INK};padding:20px 28px;">
<img src="${SITE_URL}/brand/amp-lockup-email.png" alt="${escapeHtml(
    SITE.name,
  )}" width="210" style="display:block;width:210px;max-width:62%;height:auto;border:0;outline:none;text-decoration:none;">
</td></tr>
<tr><td style="padding:28px;">${opts.body}</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid ${LINE};">
<p style="margin:0 0 6px;font-size:12px;color:${MUTED};">${SITE.name} · <a href="${SITE_URL}" style="color:${MUTED};">${SITE_DOMAIN}</a> · ${SITE.email}</p>
<p style="margin:0;font-size:10px;line-height:1.5;color:#9aa0ac;">${escapeHtml(TRADEMARK_DISCLAIMER)}</p>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0;"><tr><td style="background:${TORCH};border-radius:8px;">
<a href="${href}" style="display:inline-block;padding:12px 22px;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">${escapeHtml(
    label,
  )}</a></td></tr></table>`;
}

// ── Order emails ────────────────────────────────────────────────────────────

const PAY_NEXT: Record<string, string> = {
  AWAITING_DETAILS: "Choose how you'd like to pay on your order page and we'll send payment details.",
  DETAILS_SENT: "Follow the payment instructions on your order page, then upload your proof of payment.",
  PROOF_SUBMITTED: "We've received your payment proof and are confirming it now.",
  PAID: "Your payment is confirmed — we're preparing your order to ship.",
  REJECTED: "There was a problem with your payment. Please re-check the details on your order page.",
};

/** Client order confirmation (invoice PNG attached) + owner notification. Call
 *  from `after()` on the checkout route. Never throws. */
export async function sendOrderEmails(number: string): Promise<void> {
  const order = await loadInvoiceOrder(number);
  if (!order) return;

  const orderUrl = `${SITE_URL}/orders/${order.number}`;
  const invoice = await renderInvoicePngBuffer(number).catch(() => null);
  const attachments = invoice ? [{ filename: `invoice-${order.number}.png`, content: invoice }] : undefined;

  const itemsRows = order.items
    .map(
      (it) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid ${LINE};font-size:14px;">${escapeHtml(
          it.name,
        )} <span style="color:${MUTED};">×${it.quantity}</span></td>
<td style="padding:8px 0;border-bottom:1px solid ${LINE};font-size:14px;text-align:right;font-weight:600;">${formatPrice(
          it.priceCents * it.quantity,
        )}</td></tr>`,
    )
    .join("");

  const nextStep = PAY_NEXT[order.paymentDetailsState] ?? PAY_NEXT.AWAITING_DETAILS;
  const accountUrl = `${SITE_URL}/account/login?token=${encodeURIComponent(
    createOrderLoginToken(order.email),
  )}`;

  const clientBody = `
<h1 style="margin:0 0 6px;font-size:22px;">Thanks for your order</h1>
<p style="margin:0 0 4px;font-size:15px;color:${MUTED};">Order <strong style="color:#15171c;">${order.number}</strong></p>
<p style="margin:14px 0;font-size:15px;line-height:1.55;">${escapeHtml(nextStep)}</p>
${button(orderUrl, "View your order")}
<p style="margin:0 0 14px;font-size:13px;"><a href="${accountUrl}" style="color:${TORCH};">Access your account &amp; all orders →</a></p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">${itemsRows}
<tr><td style="padding:10px 0 0;font-size:14px;color:${MUTED};">Shipping</td><td style="padding:10px 0 0;font-size:14px;text-align:right;">${
    order.shippingCents === 0 ? "Free" : formatPrice(order.shippingCents)
  }</td></tr>
<tr><td style="padding:8px 0 0;font-size:17px;font-weight:700;">Total</td><td style="padding:8px 0 0;font-size:17px;font-weight:700;text-align:right;">${formatPrice(
    order.totalCents,
  )}</td></tr>
</table>
<p style="margin:18px 0 0;font-size:13px;color:${MUTED};">Your invoice is attached as an image, and we've also sent it to your chat with us.</p>`;

  const clientText = `Thanks for your order ${order.number}.
${nextStep}
View your order: ${orderUrl}
Total: ${formatPrice(order.totalCents)}
Your invoice is attached.`;

  const adminBody = `
<h1 style="margin:0 0 6px;font-size:20px;">New order ${order.number}</h1>
<p style="margin:0 0 10px;font-size:15px;">${formatPrice(order.totalCents)} · ${escapeHtml(order.email)}${
    order.phone ? ` · ${escapeHtml(order.phone)}` : ""
  }</p>
<p style="margin:0 0 4px;font-size:14px;color:${MUTED};">Ship to</p>
<p style="margin:0 0 14px;font-size:14px;line-height:1.5;">${[
    order.shipFullName,
    order.shipLine1,
    order.shipLine2,
    [order.shipCity, order.shipState, order.shipPostal].filter(Boolean).join(", "),
  ]
    .filter(Boolean)
    .map((l) => escapeHtml(String(l)))
    .join("<br>")}</p>
${button(`${SITE_URL}/admin/orders/${order.number}`, "Open in admin")}`;

  const adminText = `New order ${order.number}: ${formatPrice(order.totalCents)} from ${order.email}.
${SITE_URL}/admin/orders/${order.number}`;

  await Promise.allSettled([
    sendEmail({
      to: order.email,
      subject: `Your AMP Direct order ${order.number}`,
      html: layout({
        title: `Order ${order.number}`,
        preheader: `Your order ${order.number} is in — invoice attached.`,
        body: clientBody,
      }),
      text: clientText,
      attachments,
    }),
    sendEmail({
      to: ADMIN_TO,
      subject: `New order ${order.number} · ${formatPrice(order.totalCents)}`,
      html: layout({
        title: `New order ${order.number}`,
        preheader: `${formatPrice(order.totalCents)} from ${order.email}`,
        body: adminBody,
      }),
      text: adminText,
      replyTo: order.email,
      attachments,
    }),
  ]);
}

/** Email a passwordless sign-in link to the customer's account. The caller
 *  creates the token (lib/order-login) and passes the full URL. Never throws. */
export async function sendAccountLoginLink(email: string, loginUrl: string): Promise<void> {
  const body = `
<h1 style="margin:0 0 10px;font-size:20px;">Sign in to your account</h1>
<p style="margin:0 0 4px;font-size:15px;line-height:1.55;">Use the button below to access your AMP Direct account — your orders, invoices and conversations. This link works for 14 days.</p>
${button(loginUrl, "Open my account")}
<p style="margin:14px 0 0;font-size:12px;color:${MUTED};">If you didn't request this, you can ignore this email — no one can access your account without the link.</p>`;

  const text = `Sign in to your AMP Direct account:
${loginUrl}

This link works for 14 days. If you didn't request it, ignore this email.`;

  await sendEmail({
    to: email,
    subject: "Your AMP Direct sign-in link",
    html: layout({
      title: "Sign in to your account",
      preheader: "Your sign-in link for AMP Direct.",
      body,
    }),
    text,
  });
}

// ── Contact-form emails ───────────────────────────────────────────────────────

/** Client acknowledgement + owner notification for a contact-form submission.
 *  Call from `after()` on the contact route. Never throws. */
export async function sendContactEmails(input: {
  name: string;
  email: string;
  subject?: string;
  message: string;
}): Promise<void> {
  const subj = input.subject?.trim();

  const clientBody = `
<h1 style="margin:0 0 10px;font-size:20px;">Thanks for reaching out</h1>
<p style="margin:0 0 12px;font-size:15px;line-height:1.55;">Hi ${escapeHtml(
    input.name,
  )}, we got your message and a real person will get back to you shortly. Here's a copy for your records:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f7f9;border-radius:8px;">
<tr><td style="padding:14px 16px;font-size:14px;line-height:1.55;color:#374151;">${
    subj ? `<strong>${escapeHtml(subj)}</strong><br>` : ""
  }${escapeHtml(input.message).replace(/\n/g, "<br>")}</td></tr></table>
<p style="margin:14px 0 0;font-size:13px;color:${MUTED};">Need something faster? Reply to this email or use the chat on our site.</p>`;

  const clientText = `Hi ${input.name}, thanks for reaching out — we'll get back to you shortly.

Your message:
${subj ? subj + "\n" : ""}${input.message}`;

  const adminBody = `
<h1 style="margin:0 0 10px;font-size:20px;">New contact message</h1>
<p style="margin:0 0 4px;font-size:15px;"><strong>${escapeHtml(input.name)}</strong> · ${escapeHtml(
    input.email,
  )}</p>
${subj ? `<p style="margin:0 0 10px;font-size:14px;color:${MUTED};">${escapeHtml(subj)}</p>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f7f9;border-radius:8px;margin-top:8px;">
<tr><td style="padding:14px 16px;font-size:14px;line-height:1.55;color:#374151;">${escapeHtml(
    input.message,
  ).replace(/\n/g, "<br>")}</td></tr></table>`;

  const adminText = `New contact message from ${input.name} (${input.email})${
    subj ? ` — ${subj}` : ""
  }:\n${input.message}`;

  await Promise.allSettled([
    sendEmail({
      to: input.email,
      subject: "We got your message · AMP Direct",
      html: layout({
        title: "We got your message",
        preheader: "Thanks for reaching out — we'll get back to you shortly.",
        body: clientBody,
      }),
      text: clientText,
    }),
    sendEmail({
      to: ADMIN_TO,
      subject: `Contact: ${input.name}${subj ? ` — ${subj}` : ""}`,
      html: layout({
        title: "New contact message",
        preheader: `${input.name} <${input.email}>`,
        body: adminBody,
      }),
      text: adminText,
      replyTo: input.email,
    }),
  ]);
}
