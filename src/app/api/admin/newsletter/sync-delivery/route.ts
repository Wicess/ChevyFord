import { NextResponse } from "next/server";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";

/**
 * Pull the latest delivery outcome for each subscriber from Brevo's
 * transactional event log and stamp it onto NewsletterSubscriber.deliveryStatus,
 * so /admin/newsletter shows who actually receives mail vs. who bounces or is
 * blocked. Triggered only by the "Sync delivery status" button. Read-only
 * against Brevo: it sends nothing, so it never spends the daily send quota.
 *
 * Writes are grouped by status (one updateMany per bucket) rather than one
 * UPDATE per subscriber, so a sync is a handful of queries, not hundreds.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type BrevoEvent = { email?: string; date?: string; event?: string };

// Events that say nothing final about the address: queued, delayed, retried,
// or an open fired by Apple/Gmail image proxies (not a real person).
const NEUTRAL = new Set(["requests", "request", "sent", "deferred", "softbounces", "softbounce", "loadedbyproxy"]);

function mapStatus(event: string): string {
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

export async function POST() {
  await requirePath("/admin/newsletter");

  const key = process.env.BREVO_API_KEY;
  if (!key) {
    return NextResponse.json({ ok: false, error: "BREVO_API_KEY is not configured" }, { status: 500 });
  }

  // Newest first; page through the last 90 days. Capped so a huge history
  // can't run past the function limit.
  const LIMIT = 2500;
  const MAX_PAGES = 8; // up to 20,000 events
  const events: BrevoEvent[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const url = `https://api.brevo.com/v3/smtp/statistics/events?days=90&sort=desc&limit=${LIMIT}&offset=${page * LIMIT}`;
    const res = await fetch(url, { headers: { "api-key": key, accept: "application/json" }, cache: "no-store" });
    if (!res.ok) {
      if (page === 0) {
        return NextResponse.json({ ok: false, error: `Brevo event log failed (HTTP ${res.status})` }, { status: 502 });
      }
      break;
    }
    const json = (await res.json().catch(() => null)) as { events?: BrevoEvent[] } | null;
    const batch = Array.isArray(json?.events) ? json!.events! : [];
    events.push(...batch);
    if (batch.length < LIMIT) break;
  }

  // Per address: the most recent event that means something wins. An address
  // that only ever had neutral events is "sent" (in flight).
  const latest = new Map<string, string>();
  const seen = new Set<string>();
  for (const e of events) {
    const email = String(e.email ?? "").trim().toLowerCase();
    const ev = String(e.event ?? "");
    if (!email || !ev) continue;
    seen.add(email);
    if (latest.has(email) || NEUTRAL.has(ev.toLowerCase())) continue;
    latest.set(email, mapStatus(ev));
  }
  for (const email of seen) if (!latest.has(email)) latest.set(email, "sent");

  // Reconcile against EVERY subscriber so the numbers add up to the list:
  //   • seen in Brevo          → stamp the mapped status
  //   • never emailed (null)   → "not_sent" (renders ⚪ Not sent yet)
  //   • had a status but aged out of the 90-day window → leave it alone
  const subs = await db.newsletterSubscriber.findMany({ select: { id: true, email: true, deliveryStatus: true } });
  const buckets = new Map<string, string[]>();
  const counts: Record<string, number> = {};
  for (const sub of subs) {
    const mapped = latest.get(sub.email.trim().toLowerCase());
    const resulting = mapped ?? (sub.deliveryStatus == null ? "not_sent" : sub.deliveryStatus);
    if (mapped || sub.deliveryStatus == null) {
      const ids = buckets.get(resulting) ?? [];
      ids.push(sub.id);
      buckets.set(resulting, ids);
    }
    counts[resulting] = (counts[resulting] ?? 0) + 1;
  }
  const now = new Date();
  for (const [status, ids] of buckets) {
    await db.newsletterSubscriber.updateMany({
      where: { id: { in: ids } },
      data: { deliveryStatus: status, deliveryCheckedAt: now },
    });
  }

  const total = subs.length;
  const neverSent = counts["not_sent"] ?? 0;
  return NextResponse.json({ ok: true, scanned: events.length, updated: total - neverSent, neverSent, total, counts });
}
