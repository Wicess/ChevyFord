import "server-only";
import { env } from "@/lib/env";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/constants";
import { createAdminLoginToken } from "@/lib/admin-login";

/**
 * Owner alerts over ntfy + Telegram. Both degrade gracefully: without the
 * relevant env they no-op, so the app runs on `DATABASE_URL` + `AUTH_SECRET`
 * alone. Alerts are best-effort and must never block or fail a request — every
 * send is wrapped so a down relay can't throw into the order flow.
 *
 * Two ntfy topics, never shared:
 *   • orders → NTFY_TOPIC      — a new order can wait until morning.
 *   • chat   → NTFY_TOPIC_CHAT — a live visitor needs an answer now.
 * They go to different topics so each can carry its own ringtone / priority /
 * override-Do-Not-Disturb in the ntfy app. Chat DELIBERATELY never falls back
 * to the orders topic: mixing them defeats the per-topic settings and trains
 * you to ignore the alarm that matters. If NTFY_TOPIC_CHAT is unset, the chat
 * alert is simply skipped (Telegram still fires).
 */

export type AlertChannel = "orders" | "chat";

/** ntfy priority, 1 (min) … 5 (max/urgent — bypasses Do-Not-Disturb). */
export type AlertPriority = 1 | 2 | 3 | 4 | 5;

/** Owner-critical events ring at max urgency by default so a new order or a
 *  live visitor is never missed. Callers riding these topics with lower-stakes
 *  alerts (reviews, content warnings) pass an explicit lower `priority`. */
const DEFAULT_PRIORITY: Record<AlertChannel, AlertPriority> = {
  orders: 5,
  chat: 5,
};

function ntfyTopicFor(channel: AlertChannel): string | undefined {
  // No orders-topic fallback for chat — by design (see note above).
  return channel === "chat" ? env.NTFY_TOPIC_CHAT : env.NTFY_TOPIC;
}

// The owner's user id, cached per server instance. Minting a deep-link token
// needs it, and the owner row rarely changes — so we look it up once rather
// than waking Neon on every alert. `undefined` = not yet looked up.
let cachedOwnerId: string | null | undefined;

async function ownerUserId(): Promise<string | null> {
  if (cachedOwnerId !== undefined) return cachedOwnerId;
  try {
    const owner = await db.user.findFirst({
      where: { role: "SUPERADMIN" },
      select: { id: true },
    });
    cachedOwnerId = owner?.id ?? null;
  } catch {
    // Don't cache a failure — a transient DB hiccup shouldn't disable deep
    // links for the life of the instance.
    return null;
  }
  return cachedOwnerId;
}

/** Build the owner's tap-through admin deep link for a given admin path, or
 *  null if we can't (no owner row, no AUTH_SECRET, DB down). Never throws.
 *  This URL is attached ONLY as the ntfy tap action — never shown in the body
 *  and never sent to Telegram. */
async function ownerAdminDeepLink(path: string): Promise<string | null> {
  try {
    const uid = await ownerUserId();
    if (!uid) return null;
    const token = createAdminLoginToken(uid, path);
    return `${SITE_URL}/admin/link?t=${encodeURIComponent(token)}`;
  } catch {
    return null;
  }
}

async function sendNtfy(
  title: string,
  message: string,
  channel: AlertChannel,
  tags?: string[],
  priority?: AlertPriority,
  click?: string,
): Promise<void> {
  const topic = ntfyTopicFor(channel);
  if (!topic) return;
  try {
    await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
      method: "POST",
      headers: {
        Title: title,
        Priority: String(priority ?? DEFAULT_PRIORITY[channel]),
        ...(tags?.length ? { Tags: tags.join(",") } : {}),
        // Tapping the notification opens this URL directly (ntfy's tap action).
        // It is not printed in the message body.
        ...(click ? { Click: click } : {}),
      },
      body: message,
    });
  } catch {
    // best-effort
  }
}

async function sendTelegram(text: string): Promise<void> {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
    });
  } catch {
    // best-effort
  }
}

/** Fire an owner alert to every configured channel. `channel` picks the ntfy
 *  topic ("orders" default, "chat" for live-visitor messages); Telegram always
 *  receives it. Never throws. */
export async function alertOwner(opts: {
  title: string;
  message: string;
  tags?: string[];
  channel?: AlertChannel;
  /** Override the channel's default ntfy priority (orders & chat default to 5). */
  priority?: AlertPriority;
  /** Admin path to open when the owner taps the ntfy notification (e.g.
   *  "/admin/orders/AMP-1234"). Becomes the notification's tap action via a
   *  signed deep link that auto-signs-in. ntfy only — never added to Telegram
   *  and never printed in the message body. */
  path?: string;
}): Promise<void> {
  const click = opts.path ? await ownerAdminDeepLink(opts.path) : undefined;
  await Promise.allSettled([
    sendNtfy(
      opts.title,
      opts.message,
      opts.channel ?? "orders",
      opts.tags,
      opts.priority,
      click ?? undefined,
    ),
    sendTelegram(`<b>${opts.title}</b>\n${opts.message}`),
  ]);
}
