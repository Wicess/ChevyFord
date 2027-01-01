import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/auth";
import { db } from "@/lib/db";
import { sendEmail, buildOrderRecoveryEmail } from "@/lib/email";
import { SITE_URL } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Abandoned-ORDER recovery (distinct from the abandoned-CART cron): one kind
 * nudge to orders that were placed but never paid, pointing at a magic pay-link
 * that auto-authenticates the buyer onto their live payment page.
 *
 * Selection: paymentStatus UNPAID, not canceled/refunded, no payment proof
 * uploaded, has an email, placed between ~2h ago (so we never nag someone
 * mid-checkout) and 7 days ago, and never nudged before (recoveryEmailSentAt
 * IS NULL — the de-dup key).
 *
 * Triggers:
 *   · POST /api/cron/order-recovery       — admin button on /admin/orders
 *                                            (requireAdmin) OR Bearer CRON_SECRET
 *   · GET  /api/cron/order-recovery       — cron, Bearer CRON_SECRET only
 *   · ?dryRun=1 on either                 — preview: lists who WOULD be emailed
 *                                            and renders each email to the OS temp
 *                                            dir; sends nothing, writes nothing.
 *
 * Admin-triggered from /admin/orders. The GET (cron) entry is ready, but it is
 * NOT scheduled in vercel.json yet — add it there to run daily once the store
 * is taking orders.
 */

const RECOVERY_MIN_AGE_MS = 2 * 60 * 60 * 1000; // 2h — don't nag mid-checkout
// The email promises a 24-hour hold, so it only makes sense for a recent order.
// This also stops the first scheduled run from mailing the whole unpaid backlog.
const RECOVERY_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const RECOVERY_MAX_BATCH = 40;

type RecoveryOutcome = {
  processed: number;
  sent: number;
  skipped: number;
  dryRun: boolean;
  orders: Array<{
    number: string;
    email: string;
    totalCents: number;
    ageHours: number;
    payUrl: string;
    previewFile?: string;
    status: "would-send" | "sent" | "send-failed";
    error?: string;
  }>;
};

function customerName(order: {
  user: { name: string | null } | null;
  shipFullName: string | null;
}): string | null {
  if (order.shipFullName?.trim()) return order.shipFullName.trim();
  if (order.user?.name?.trim()) return order.user.name.trim();
  return null;
}

async function runRecovery(dryRun: boolean): Promise<RecoveryOutcome> {
  const now = Date.now();
  const cutoff = new Date(now - RECOVERY_MIN_AGE_MS);

  const orders = await db.order.findMany({
    where: {
      paidAt: null,
      hiddenFromStats: false,
      recoveryEmailSentAt: null,
      status: { notIn: ["CANCELLED", "REFUNDED", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"] },
      email: { not: "" },
      // A buyer who already uploaded proof has paid as far as they're concerned —
      // "complete your payment" would be wrong, and alarming.
      paymentDetailsState: { notIn: ["PROOF_SUBMITTED", "PAID"] },
      createdAt: { lt: cutoff, gt: new Date(now - RECOVERY_MAX_AGE_MS) },
    },
    orderBy: { createdAt: "asc" },
    take: RECOVERY_MAX_BATCH,
    select: {
      id: true,
      number: true,
      email: true,
      totalCents: true,
      createdAt: true,
      shipFullName: true,
      user: { select: { name: true } },
    },
  });

  const outcome: RecoveryOutcome = {
    processed: orders.length,
    sent: 0,
    skipped: 0,
    dryRun,
    orders: [],
  };

  for (const order of orders) {
    const payUrl = `${SITE_URL}/orders/${order.number}`;
    const ageHours =
      Math.round(((now - order.createdAt.getTime()) / (60 * 60 * 1000)) * 10) / 10;

    const tpl = buildOrderRecoveryEmail({
      number: order.number,
      customer: customerName(order),
      totalCents: order.totalCents,
    });

    if (dryRun) {
      // Render to the OS temp dir for the owner to eyeball — NEVER send.
      let previewFile: string | undefined;
      try {
        previewFile = join(tmpdir(), `amp-recovery-${order.number}.html`);
        await writeFile(previewFile, tpl.html, "utf8");
      } catch {
        previewFile = undefined;
      }
      outcome.orders.push({
        number: order.number,
        email: order.email,
        totalCents: order.totalCents,
        ageHours,
        payUrl,
        previewFile,
        status: "would-send",
      });
      continue;
    }

    const result = await sendEmail({
      to: order.email,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
    });

    if (!result.sent) {
      outcome.skipped++;
      outcome.orders.push({
        number: order.number,
        email: order.email,
        totalCents: order.totalCents,
        ageHours,
        payUrl,
        status: "send-failed",
        error: "not sent (Brevo key missing or send failed)",
      });
      continue;
    }

    // De-dup: only stamp after a confirmed send, so a transient failure can be
    // retried on the next run instead of being silently skipped forever.
    await db.order.update({
      where: { id: order.id },
      data: { recoveryEmailSentAt: new Date() },
    });
    outcome.sent++;
    outcome.orders.push({
      number: order.number,
      email: order.email,
      totalCents: order.totalCents,
      ageHours,
      payUrl,
      status: "sent",
    });
  }

  return outcome;
}

function wantsDryRun(req: Request): boolean {
  const url = new URL(req.url);
  const q = url.searchParams.get("dryRun");
  return q === "1" || q === "true";
}

function cronAuthed(req: Request): boolean {
  const auth = req.headers.get("authorization");
  return Boolean(process.env.CRON_SECRET) && auth === `Bearer ${process.env.CRON_SECRET}`;
}

export async function GET(req: Request) {
  if (!cronAuthed(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const outcome = await runRecovery(wantsDryRun(req));
  return NextResponse.json({ ok: true, data: outcome });
}

export async function POST(req: Request) {
  // Admin session OR the cron secret may trigger it. dryRun can come from the
  // query (?dryRun=1) or the JSON body ({ "dryRun": true }).
  let authed = cronAuthed(req);
  if (!authed) {
    try {
      await requireAdmin();
      authed = true;
    } catch {
      authed = false;
    }
  }
  if (!authed) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let bodyDryRun = false;
  try {
    const body = (await req.json()) as { dryRun?: boolean } | null;
    bodyDryRun = Boolean(body?.dryRun);
  } catch {
    /* no body — fine */
  }

  const outcome = await runRecovery(wantsDryRun(req) || bodyDryRun);
  return NextResponse.json({ ok: true, data: outcome });
}
