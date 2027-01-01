import "server-only";

/**
 * Brevo's transactional event log, shared by the newsletter "Sync delivery
 * status" button and per-campaign "Verify delivery". Read-only: it sends
 * nothing, so it never spends the daily send quota.
 */
export type BrevoEvent = { email?: string; date?: string; event?: string; subject?: string };

// Events that say nothing final about the address: queued, delayed, retried,
// or an open fired by Apple/Gmail image proxies (not a real person).
export const NEUTRAL_EVENTS = new Set(["requests", "request", "sent", "deferred", "softbounces", "softbounce", "loadedbyproxy"]);

/** Brevo event name → our delivery vocabulary. */
export function mapBrevoEvent(event: string): string {
  switch (event.toLowerCase()) {
    case "delivered":
      return "received";
    case "opened":
    case "uniqueopened":
    case "firstopening":
      return "opened";
    case "clicks":
    case "click":
    case "clicked":
      return "clicked";
    case "hardbounces":
    case "hardbounce":
    case "bounces":
    case "invalid":
    case "invalid_email":
    case "error":
      return "bounced";
    case "blocked":
    case "unsubscribed":
      return "suppressed";
    case "spam":
    case "complaint":
      return "complained";
    default:
      return "sent";
  }
}

/**
 * Newest-first events for the last `days` days (1–90). Capped at 8 pages of
 * 2,500 so a huge history can't run past the function limit. Returns null
 * when the key is missing or the first page fails.
 */
export async function fetchBrevoEvents(days: number): Promise<BrevoEvent[] | null> {
  const key = process.env.BREVO_API_KEY;
  if (!key) return null;
  const d = Math.max(1, Math.min(90, Math.ceil(days)));
  const LIMIT = 2500;
  const MAX_PAGES = 8;
  const events: BrevoEvent[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const url = `https://api.brevo.com/v3/smtp/statistics/events?days=${d}&sort=desc&limit=${LIMIT}&offset=${page * LIMIT}`;
    const res = await fetch(url, { headers: { "api-key": key, accept: "application/json" }, cache: "no-store" });
    if (!res.ok) {
      if (page === 0) return null;
      break;
    }
    const json = (await res.json().catch(() => null)) as { events?: BrevoEvent[] } | null;
    const batch = Array.isArray(json?.events) ? json!.events! : [];
    events.push(...batch);
    if (batch.length < LIMIT) break;
  }
  return events;
}

/**
 * Per address, the most recent event that means something (events arrive
 * newest first). Addresses with only neutral events come back as "sent".
 */
export function latestStatusByEmail(events: BrevoEvent[]): Map<string, string> {
  const latest = new Map<string, string>();
  const seen = new Set<string>();
  for (const e of events) {
    const email = String(e.email ?? "").trim().toLowerCase();
    const ev = String(e.event ?? "");
    if (!email || !ev) continue;
    seen.add(email);
    if (latest.has(email) || NEUTRAL_EVENTS.has(ev.toLowerCase())) continue;
    latest.set(email, mapBrevoEvent(ev));
  }
  for (const email of seen) if (!latest.has(email)) latest.set(email, "sent");
  return latest;
}
