import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { markVisitorMilestone } from "@/lib/analytics";
import { parseUserAgent } from "@/lib/user-agent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
});

/** Persist (or reactivate) a push subscription, keyed by its endpoint. */
export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const sessionId = req.cookies.get("amp_sid")?.value ?? null;
  const { endpoint, keys } = parsed.data;
  const { device, browser, os } = parseUserAgent(req.headers.get("user-agent"));
  const country = req.headers.get("x-vercel-ip-country");

  await db.pushSubscription.upsert({
    where: { endpoint },
    create: { endpoint, p256dh: keys.p256dh, auth: keys.auth, sessionId, active: true, device, browser, os, country },
    update: { p256dh: keys.p256dh, auth: keys.auth, active: true, device, browser, os, country, ...(sessionId ? { sessionId } : {}) },
  });

  await markVisitorMilestone(sessionId, "push-subscribe");
  if (sessionId) {
    await db.pwaInstall.updateMany({
      where: { sessionId },
      data: { notificationsEnabled: true, notificationsAcceptedAt: new Date(), pushEndpoint: endpoint },
    });
  }
  return NextResponse.json({ ok: true });
}

/** Deactivate a subscription (opt-out / browser revoke). */
export async function DELETE(req: NextRequest) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const endpoint = (raw as { endpoint?: string })?.endpoint;
  if (!endpoint) return NextResponse.json({ ok: false }, { status: 400 });
  await db.pushSubscription.updateMany({ where: { endpoint }, data: { active: false } });
  return NextResponse.json({ ok: true });
}
