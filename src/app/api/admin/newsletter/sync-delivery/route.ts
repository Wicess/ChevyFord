import { NextResponse } from "next/server";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { fetchBrevoEvents, latestStatusByEmail } from "@/lib/brevo-events";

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

export async function POST() {
  await requirePath("/admin/newsletter");

  const key = process.env.BREVO_API_KEY;
  if (!key) {
    return NextResponse.json({ ok: false, error: "BREVO_API_KEY is not configured" }, { status: 500 });
  }

  const events = await fetchBrevoEvents(90);
  if (!events) {
    return NextResponse.json({ ok: false, error: "Couldn't read Brevo's event log" }, { status: 502 });
  }
  const latest = latestStatusByEmail(events);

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
