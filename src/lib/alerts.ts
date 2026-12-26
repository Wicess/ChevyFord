import "server-only";
import { env } from "@/lib/env";

/**
 * Owner alerts over ntfy + Telegram. Both degrade gracefully: without the
 * relevant env they no-op, so the app runs on `DATABASE_URL` + `AUTH_SECRET`
 * alone. Alerts are best-effort and must never block or fail a request — every
 * send is wrapped so a down relay can't throw into the order flow.
 */

async function sendNtfy(title: string, message: string, tags?: string[]): Promise<void> {
  const topic = env.NTFY_TOPIC;
  if (!topic) return;
  try {
    await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
      method: "POST",
      headers: {
        Title: title,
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

/** Fire an owner alert to every configured channel. Never throws. */
export async function alertOwner(opts: {
  title: string;
  message: string;
  tags?: string[];
}): Promise<void> {
  await Promise.allSettled([
    sendNtfy(opts.title, opts.message, opts.tags),
    sendTelegram(`<b>${opts.title}</b>\n${opts.message}`),
  ]);
}
