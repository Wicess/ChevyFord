import "server-only";
import { env } from "@/lib/env";
import { SITE, SITE_URL, SITE_DOMAIN, TRADEMARK_DISCLAIMER } from "@/lib/constants";
import { formatPrice } from "@/lib/utils";
import { loadInvoiceOrder, renderInvoicePngBuffer, type InvoiceOrder } from "@/lib/invoice";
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
 *
 * The templates are hand-built, table-based, inline-styled HTML so they render
 * consistently across Gmail / Apple Mail / Outlook / mobile. No external CSS,
 * no web fonts, no flexbox — the lowest-common-denominator email box model.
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

// ── Design tokens ─────────────────────────────────────────────────────────────

const INK = "#0a0b0d"; // header / darkest
const INK_2 = "#15171c"; // body text
const TORCH = "#c8102e"; // brand accent
const TORCH_DK = "#a50d25"; // button gradient foot / pressed
const MUTED = "#6b7280";
const FAINT = "#9aa0ac";
const LINE = "#e7e9ee";
const SOFT = "#f6f7f9"; // panel fill
const PAPER = "#ffffff";
const PAGE = "#eceef2"; // email background
const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

// ── Reusable pieces ───────────────────────────────────────────────────────────

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function firstName(full?: string | null, email?: string): string {
  const n = (full ?? "").trim().split(/\s+/)[0];
  if (n) return n;
  const local = (email ?? "").split("@")[0] ?? "";
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : "there";
}

/** Small torch-red tracked eyebrow above a heading. */
function eyebrow(text: string, color = TORCH): string {
  return `<p style="margin:0 0 10px;font-size:11px;font-weight:700;letter-spacing:2.5px;text-transform:uppercase;color:${color};">${escapeHtml(
    text,
  )}</p>`;
}

function h1(text: string): string {
  return `<h1 style="margin:0 0 6px;font-size:26px;line-height:1.15;font-weight:800;letter-spacing:-0.4px;color:${INK_2};">${escapeHtml(
    text,
  )}</h1>`;
}

function lead(html: string): string {
  return `<p style="margin:14px 0 0;font-size:15px;line-height:1.6;color:#374151;">${html}</p>`;
}

/** Status pill — colored outline + tinted fill. */
function pill(text: string, color: string, bg: string): string {
  return `<span style="display:inline-block;padding:6px 13px;border:1px solid ${color};background:${bg};border-radius:999px;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${color};">${escapeHtml(
    text,
  )}</span>`;
}

/** Bulletproof primary button (torch), with an Outlook VML fallback. */
function button(href: string, label: string): string {
  const safe = escapeHtml(label);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 6px;">
<tr><td align="center" bgcolor="${TORCH}" style="border-radius:10px;background:${TORCH};background-image:linear-gradient(180deg,${TORCH},${TORCH_DK});">
<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="${href}" style="height:48px;v-text-anchor:middle;width:260px;" arcsize="20%" strokecolor="${TORCH_DK}" fillcolor="${TORCH}"><w:anchorlock/><center style="color:#ffffff;font-family:${FONT};font-size:15px;font-weight:bold;"><![endif]-->
<a href="${href}" style="display:inline-block;padding:14px 30px;color:#ffffff;font-size:15px;font-weight:700;line-height:20px;text-decoration:none;border-radius:10px;">${safe} &rarr;</a>
<!--[if mso]></center></v:roundrect><![endif]-->
</td></tr></table>`;
}

function textLink(href: string, label: string): string {
  return `<a href="${href}" style="color:${TORCH};font-weight:600;text-decoration:none;">${escapeHtml(
    label,
  )}</a>`;
}

/** Soft rounded panel wrapper. */
function panel(inner: string, pad = "18px 20px"): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 0;background:${SOFT};border:1px solid ${LINE};border-radius:14px;"><tr><td style="padding:${pad};">${inner}</td></tr></table>`;
}

function divider(top = 14, bottom = 14): string {
  return `<div style="border-top:1px solid ${LINE};height:0;line-height:0;margin:${top}px 0 ${bottom}px;">&nbsp;</div>`;
}

/** The outer branded shell. */
function layout(opts: { title: string; preheader: string; body: string }): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><meta name="color-scheme" content="light"><title>${escapeHtml(
    opts.title,
  )}</title></head>
<body style="margin:0;padding:0;background:${PAGE};-webkit-text-size-adjust:100%;font-family:${FONT};color:${INK_2};">
<span style="display:none!important;visibility:hidden;opacity:0;color:${PAGE};height:0;width:0;overflow:hidden;mso-hide:all;">${escapeHtml(
    opts.preheader,
  )}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${PAGE};"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;background:${PAPER};border-radius:16px;overflow:hidden;border:1px solid #dfe2e8;">

<!-- Header -->
<tr><td style="background:${INK};padding:22px 32px;">
<img src="${SITE_URL}/brand/amp-lockup-email.png" alt="${escapeHtml(
    SITE.name,
  )}" width="200" height="66" style="display:block;width:200px;max-width:60%;height:auto;border:0;outline:none;text-decoration:none;">
</td></tr>
<tr><td style="height:4px;line-height:4px;font-size:0;background:${TORCH};background-image:linear-gradient(90deg,${TORCH},${TORCH_DK});">&nbsp;</td></tr>

<!-- Body -->
<tr><td style="padding:32px;">${opts.body}</td></tr>

<!-- Footer -->
<tr><td style="background:#fafbfc;border-top:1px solid ${LINE};padding:22px 32px;">
<p style="margin:0 0 4px;font-size:13px;font-weight:700;color:${INK_2};letter-spacing:0.2px;">${escapeHtml(
    SITE.name,
  )}</p>
<p style="margin:0 0 12px;font-size:12px;color:${MUTED};">Road-tested Chevrolet &amp; Ford parts · Ships to all 50 states</p>
<p style="margin:0 0 10px;font-size:12px;color:${MUTED};">
<a href="${SITE_URL}" style="color:${MUTED};text-decoration:none;">${SITE_DOMAIN}</a>
&nbsp;·&nbsp;<a href="mailto:${SITE.email}" style="color:${MUTED};text-decoration:none;">${SITE.email}</a>
</p>
<p style="margin:0;font-size:10px;line-height:1.6;color:${FAINT};">${escapeHtml(TRADEMARK_DISCLAIMER)}</p>
</td></tr>

</table>
<p style="margin:16px 0 0;font-size:11px;color:${FAINT};">You're receiving this because you contacted or ordered from ${escapeHtml(
    SITE.shortName,
  )}.</p>
</td></tr></table>
</body></html>`;
}

// ── Status copy ───────────────────────────────────────────────────────────────

const PAY_NEXT: Record<string, string> = {
  AWAITING_DETAILS: "Pick how you'd like to pay on your order page and we'll send the payment details right over.",
  DETAILS_SENT: "Follow the payment instructions on your order page, then upload your proof of payment.",
  PROOF_SUBMITTED: "We've received your payment proof and are confirming it now — you'll hear from us shortly.",
  PAID: "Your payment is confirmed. We're preparing your order to ship.",
  REJECTED: "There was a problem with your payment. Please re-check the details on your order page.",
};

const PAY_PILL: Record<string, { text: string; color: string; bg: string }> = {
  PAID: { text: "Paid", color: "#047857", bg: "#ecfdf5" },
  PROOF_SUBMITTED: { text: "Under review", color: "#b45309", bg: "#fffbeb" },
  DETAILS_SENT: { text: "Awaiting payment", color: "#b45309", bg: "#fffbeb" },
  AWAITING_DETAILS: { text: "Awaiting payment", color: "#b45309", bg: "#fffbeb" },
  REJECTED: { text: "Payment rejected", color: TORCH, bg: "#fef2f3" },
};

// ── Order emails ──────────────────────────────────────────────────────────────

type Built = { subject: string; html: string; text: string };

/** Pure builder for the two order emails — no I/O, so it's previewable/testable. */
export function buildOrderEmails(order: InvoiceOrder): { client: Built; admin: Built } {
  const orderUrl = `${SITE_URL}/orders/${order.number}`;
  const nextStep = PAY_NEXT[order.paymentDetailsState] ?? PAY_NEXT.AWAITING_DETAILS;
  const status = PAY_PILL[order.paymentDetailsState] ?? PAY_PILL.AWAITING_DETAILS;
  const orderDate = order.createdAt.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const accountUrl = `${SITE_URL}/account/login?token=${encodeURIComponent(
    createOrderLoginToken(order.email),
  )}`;

  const itemsRows = order.items
    .map(
      (it) => `<tr>
<td style="padding:11px 0;border-bottom:1px solid ${LINE};font-size:14px;line-height:1.4;color:${INK_2};">${escapeHtml(
        it.name,
      )}${it.sku ? `<br><span style="font-size:12px;color:${FAINT};">${escapeHtml(it.sku)}</span>` : ""}</td>
<td style="padding:11px 10px;border-bottom:1px solid ${LINE};font-size:13px;color:${MUTED};text-align:center;white-space:nowrap;">×${
        it.quantity
      }</td>
<td style="padding:11px 0;border-bottom:1px solid ${LINE};font-size:14px;font-weight:600;color:${INK_2};text-align:right;white-space:nowrap;">${formatPrice(
        it.priceCents * it.quantity,
      )}</td></tr>`,
    )
    .join("");

  const totalRow = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:${strong ? "12px 0 0" : "6px 0 0"};font-size:${
      strong ? "17px" : "14px"
    };${strong ? "font-weight:800;color:" + INK_2 : "color:" + MUTED};">${escapeHtml(label)}</td>
<td style="padding:${strong ? "12px 0 0" : "6px 0 0"};font-size:${
      strong ? "17px" : "14px"
    };${strong ? "font-weight:800;color:" + INK_2 : "color:" + INK_2};text-align:right;">${value}</td></tr>`;

  const shipLines = [
    order.shipFullName,
    order.shipLine1,
    order.shipLine2,
    [order.shipCity, order.shipState, order.shipPostal].filter(Boolean).join(", "),
  ]
    .filter((l) => Boolean(l && String(l).trim()))
    .map((l) => escapeHtml(String(l)))
    .join("<br>");

  const clientBody = `
${eyebrow("Order confirmed")}
${h1(`Thank you, ${firstName(order.shipFullName, order.email)}.`)}
${lead(escapeHtml(nextStep))}

${panel(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="font-size:12px;color:${MUTED};">Order number<br><span style="font-size:16px;font-weight:700;color:${INK_2};letter-spacing:0.3px;">${
      order.number
    }</span></td>
<td align="right" style="vertical-align:top;">${pill(status.text, status.color, status.bg)}<br><span style="font-size:12px;color:${FAINT};">${orderDate}</span></td>
</tr></table>`,
    "16px 18px",
  )}

${button(orderUrl, "View your order")}
<p style="margin:4px 0 0;font-size:13px;">${textLink(accountUrl, "Access your account & all orders →")}</p>

${panel(
    `<p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${MUTED};">Order summary</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${itemsRows}</table>
${divider(14, 8)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${totalRow("Subtotal", formatPrice(order.subtotalCents))}
${order.discountCents > 0 ? totalRow("Discount", `−${formatPrice(order.discountCents)}`) : ""}
${totalRow("Shipping", order.shippingCents === 0 ? "Free" : formatPrice(order.shippingCents))}
${order.taxCents > 0 ? totalRow("Tax", formatPrice(order.taxCents)) : ""}
${totalRow("Total", formatPrice(order.totalCents), true)}
</table>`,
    "18px 20px",
  )}

${
    shipLines
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 0;"><tr>
<td style="vertical-align:top;font-size:12px;color:${MUTED};">Shipping to<br><span style="font-size:14px;line-height:1.6;color:${INK_2};">${shipLines}</span></td>
<td align="right" style="vertical-align:top;font-size:12px;color:${MUTED};">Contact<br><span style="font-size:14px;color:${INK_2};">${escapeHtml(
          order.email,
        )}</span>${order.phone ? `<br><span style="font-size:14px;color:${INK_2};">${escapeHtml(order.phone)}</span>` : ""}</td>
</tr></table>`
      : ""
  }

<p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:${MUTED};">Your full invoice is attached as an image, and it's waiting in your chat with us too. Questions about fitment or payment? Just reply to this email.</p>`;

  const clientText = `Thank you for your order, ${firstName(order.shipFullName, order.email)}.

Order ${order.number} · ${orderDate} · ${status.text}
${nextStep}

View your order: ${orderUrl}
Your account: ${accountUrl}

Total: ${formatPrice(order.totalCents)}
Your invoice is attached.

— ${SITE.name}, ${SITE_DOMAIN}`;

  const adminBody = `
${eyebrow("New order", TORCH)}
${h1(`${formatPrice(order.totalCents)} · ${order.number}`)}
${lead(`From <strong style="color:${INK_2};">${escapeHtml(order.email)}</strong>${
    order.phone ? ` · ${escapeHtml(order.phone)}` : ""
  }`)}

${panel(
    `<p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${MUTED};">Ship to</p>
<p style="margin:0;font-size:14px;line-height:1.6;color:${INK_2};">${shipLines || escapeHtml(order.email)}</p>`,
    "16px 18px",
  )}

${panel(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${itemsRows}
<tr><td style="padding:12px 0 0;font-size:16px;font-weight:800;color:${INK_2};">Total</td><td></td><td style="padding:12px 0 0;font-size:16px;font-weight:800;color:${INK_2};text-align:right;">${formatPrice(
      order.totalCents,
    )}</td></tr></table>`,
    "18px 20px",
  )}

${button(`${SITE_URL}/admin/orders/${order.number}`, "Open in admin")}
<p style="margin:4px 0 0;font-size:13px;color:${MUTED};">Next step: send this buyer their payment details from the order page.</p>`;

  const adminText = `New order ${order.number}: ${formatPrice(order.totalCents)} from ${order.email}${
    order.phone ? ` (${order.phone})` : ""
  }.
Ship to: ${shipLines.replace(/<br>/g, ", ")}
Open: ${SITE_URL}/admin/orders/${order.number}`;

  return {
    client: {
      subject: `Your ${SITE.shortName} order ${order.number} is confirmed`,
      html: layout({
        title: `Order ${order.number}`,
        preheader: `Order ${order.number} confirmed — invoice attached. ${nextStep}`,
        body: clientBody,
      }),
      text: clientText,
    },
    admin: {
      subject: `🏁 New order ${order.number} · ${formatPrice(order.totalCents)}`,
      html: layout({
        title: `New order ${order.number}`,
        preheader: `${formatPrice(order.totalCents)} from ${order.email} — send payment details.`,
        body: adminBody,
      }),
      text: adminText,
    },
  };
}

/** Client order confirmation (invoice PNG attached) + owner notification. Call
 *  from `after()` on the checkout route. Never throws. */
export async function sendOrderEmails(number: string): Promise<void> {
  const order = await loadInvoiceOrder(number);
  if (!order) return;

  const invoice = await renderInvoicePngBuffer(number).catch(() => null);
  const attachments = invoice ? [{ filename: `invoice-${order.number}.png`, content: invoice }] : undefined;

  const { client, admin } = buildOrderEmails(order);

  await Promise.allSettled([
    sendEmail({ to: order.email, ...client, attachments }),
    sendEmail({ to: ADMIN_TO, ...admin, replyTo: order.email, attachments }),
  ]);
}

/** Email a passwordless sign-in link to the customer's account. The caller
 *  creates the token (lib/order-login) and passes the full URL. Never throws. */
export async function sendAccountLoginLink(email: string, loginUrl: string): Promise<void> {
  const body = `
${eyebrow("Secure sign-in")}
${h1("Sign in to your account")}
${lead(
    `Use the button below to open your ${escapeHtml(
      SITE.shortName,
    )} account — your orders, invoices and conversations, all in one place. This link works for 14 days.`,
  )}
${button(loginUrl, "Open my account")}
<p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:${MUTED};">If the button doesn't work, copy and paste this link into your browser:<br><a href="${loginUrl}" style="color:${TORCH};word-break:break-all;">${loginUrl}</a></p>
<p style="margin:16px 0 0;font-size:12px;color:${FAINT};">Didn't request this? You can safely ignore this email — no one can access your account without the link.</p>`;

  const text = `Sign in to your ${SITE.shortName} account:
${loginUrl}

This link works for 14 days. If you didn't request it, ignore this email.`;

  await sendEmail({
    to: email,
    subject: `Your ${SITE.shortName} sign-in link`,
    html: layout({
      title: "Sign in to your account",
      preheader: `Your sign-in link for ${SITE.shortName}.`,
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
  const quoted = escapeHtml(input.message).replace(/\n/g, "<br>");

  const messagePanel = panel(
    `${subj ? `<p style="margin:0 0 8px;font-size:14px;font-weight:700;color:${INK_2};">${escapeHtml(subj)}</p>` : ""}
<p style="margin:0;font-size:14px;line-height:1.6;color:#374151;">${quoted}</p>`,
    "16px 18px",
  );

  const clientBody = `
${eyebrow("Message received")}
${h1(`Thanks, ${escapeHtml(firstName(input.name, input.email))}.`)}
${lead(
    "We've got your message and a real person on our team will get back to you — usually within one business day. Here's a copy for your records:",
  )}
${messagePanel}
${button(`${SITE_URL}/contact`, "Visit our site")}
<p style="margin:16px 0 0;font-size:13px;line-height:1.6;color:${MUTED};">Need something faster? Just reply to this email, or use the live chat on any page of our site.</p>`;

  const clientText = `Hi ${input.name}, thanks for reaching out — a real person will get back to you shortly (usually within one business day).

Your message:
${subj ? subj + "\n" : ""}${input.message}

— ${SITE.name}, ${SITE_DOMAIN}`;

  const adminBody = `
${eyebrow("New contact message", TORCH)}
${h1(escapeHtml(input.name))}
${lead(
    `${textLink(`mailto:${input.email}`, input.email)}${
      subj ? ` &nbsp;·&nbsp; <span style="color:${MUTED};">${escapeHtml(subj)}</span>` : ""
    }`,
  )}
${messagePanel}
${button(`mailto:${input.email}${subj ? `?subject=${encodeURIComponent("Re: " + subj)}` : ""}`, "Reply by email")}
<p style="margin:4px 0 0;font-size:13px;color:${MUTED};">This also landed in your chat inbox as a thread.</p>`;

  const adminText = `New contact message from ${input.name} (${input.email})${subj ? ` — ${subj}` : ""}:

${input.message}`;

  await Promise.allSettled([
    sendEmail({
      to: input.email,
      subject: `We got your message · ${SITE.shortName}`,
      html: layout({
        title: "We got your message",
        preheader: "Thanks for reaching out — a real person will get back to you shortly.",
        body: clientBody,
      }),
      text: clientText,
    }),
    sendEmail({
      to: ADMIN_TO,
      subject: `✉️ Contact: ${input.name}${subj ? ` — ${subj}` : ""}`,
      html: layout({
        title: "New contact message",
        preheader: `${input.name} <${input.email}>${subj ? ` — ${subj}` : ""}`,
        body: adminBody,
      }),
      text: adminText,
      replyTo: input.email,
    }),
  ]);
}

// ── Order recovery (placed but never paid) ────────────────────────────────────

/** Pure builder for the one-time "complete your payment" nudge. */
export function buildOrderRecoveryEmail(input: {
  number: string;
  customer: string | null;
  totalCents: number;
}): Built {
  const orderUrl = `${SITE_URL}/orders/${input.number}`;
  const hi = input.customer ? `Hi ${escapeHtml(input.customer.split(" ")[0])},` : "Hi there,";
  const body = `
${eyebrow("Your order is on hold")}
${h1(`Finish your payment for ${escapeHtml(input.number)}`)}
${lead(
    `${hi} your order for <strong>${formatPrice(input.totalCents)}</strong> is reserved, but we haven't received payment yet. We're holding your parts for the next 24 hours — open your order to see the payment details and complete it in a minute.`,
  )}
${button(orderUrl, "Complete my payment")}
<p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:${MUTED};">Already paid? Upload your payment screenshot on the order page and we'll confirm it right away. Questions? Just reply to this email.</p>`;
  const text = `${input.customer ? `Hi ${input.customer.split(" ")[0]},` : "Hi there,"}

Your order ${input.number} for ${formatPrice(input.totalCents)} is reserved, but we haven't received payment yet. We're holding your parts for 24 hours.

Complete your payment: ${orderUrl}

Already paid? Upload your payment screenshot on the order page.`;
  return {
    subject: `Complete your payment — order ${input.number}`,
    html: layout({
      title: "Complete your payment",
      preheader: `Your ${SITE.shortName} order is reserved for 24 hours.`,
      body,
    }),
    text,
  };
}

/** A standalone invoice from /admin/invoices — shown inline and attached (some
 *  mail apps block remote images; the attachment always shows). */
export function buildManualInvoiceEmail(input: {
  number: string;
  customer: string;
  totalCents: number;
  imageUrl: string;
  dueDate?: string;
}): Built {
  const hi = input.customer ? `Hi ${escapeHtml(input.customer.split(" ")[0])},` : "Hi there,";
  const due = input.dueDate ? ` It's due by <strong>${escapeHtml(input.dueDate)}</strong>.` : "";
  const body = `
${eyebrow("Your invoice")}
${h1(`Invoice ${escapeHtml(input.number)} — ${formatPrice(input.totalCents)}`)}
${lead(`${hi} here's your invoice from ${escapeHtml(SITE.name)}.${due} Reply to this email with any questions or to confirm.`)}
<p style="margin:18px 0 0;"><img src="${input.imageUrl}" alt="Invoice ${escapeHtml(input.number)}" width="520" style="display:block;width:100%;max-width:520px;height:auto;border:1px solid #e5e7eb;border-radius:8px;" /></p>
<p style="margin:14px 0 0;font-size:12px;line-height:1.6;color:${MUTED};">The invoice is also attached to this email.</p>`;
  const text = `${input.customer ? `Hi ${input.customer.split(" ")[0]},` : "Hi there,"}

Here's your invoice ${input.number} for ${formatPrice(input.totalCents)} from ${SITE.name}.${input.dueDate ? ` Due by ${input.dueDate}.` : ""}

View it: ${input.imageUrl}

Reply to this email with any questions.`;
  return {
    subject: `Invoice ${input.number} — ${formatPrice(input.totalCents)} · ${SITE.shortName}`,
    html: layout({ title: `Invoice ${input.number}`, preheader: `Your invoice for ${formatPrice(input.totalCents)}.`, body }),
    text,
  };
}
