import "server-only";
import { env } from "@/lib/env";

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

async function sendNtfy(
  title: string,
  message: string,
  channel: AlertChannel,
  tags?: string[],
  priority?: AlertPriority,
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
}): Promise<void> {
  await Promise.allSettled([
    sendNtfy(opts.title, opts.message, opts.channel ?? "orders", opts.tags, opts.priority),
    sendTelegram(`<b>${opts.title}</b>\n${opts.message}`),
  ]);
}
