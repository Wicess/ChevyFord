import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { linkVisitorEmail, markVisitorMilestone } from "@/lib/analytics";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().email(),
  source: z.string().trim().max(40).optional(),
});

/** The welcome code shown to new subscribers (admin-configurable later). */
const WELCOME_CODE = "WELCOME15";

/**
 * Newsletter signup → 15% welcome code. One idempotent upsert per submit (keyed
 * on the unique email), so no duplicate rows and no polling: DB touch happens
 * only on an actual subscribe, never on page load (the popup gates itself
 * client-side). Degrades to a friendly success even if the DB is briefly down,
 * so the discount flow never hard-fails for the shopper.
 */
export async function POST(req: NextRequest) {
  const ip = await getClientIp().catch(() => "unknown");
  const limit = await enforceRateLimit({
    name: "newsletter",
    identifier: `ip:${ip}`,
    requests: 5,
    window: "10 m",
  });
  if (!limit.success) {
    return NextResponse.json({ error: "Please wait a moment and try again." }, { status: 429 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  const email = parsed.data.email.toLowerCase();
  const source = parsed.data.source ?? "popup-15";

  // Signup location from Vercel's edge geo headers — free, no lookup call.
  const geo = (k: string) => {
    const v = req.headers.get(k);
    if (!v) return null;
    try {
      return decodeURIComponent(v);
    } catch {
      return v;
    }
  };
  const ipCountry = geo("x-vercel-ip-country");
  const ipRegion = geo("x-vercel-ip-country-region");
  const ipCity = geo("x-vercel-ip-city");

  try {
    await db.newsletterSubscriber.upsert({
      where: { email },
      create: { email, source, active: true, ipCountry, ipRegion, ipCity },
      update: { active: true, unsubscribedAt: null },
    });
  } catch {
    // Non-fatal: still hand the shopper their code so the UX never breaks.
  }
  const sid = req.cookies.get("amp_sid")?.value ?? null;
  await markVisitorMilestone(sid, "newsletter");
  await linkVisitorEmail(sid, email);

  return NextResponse.json({ ok: true, code: WELCOME_CODE });
}
