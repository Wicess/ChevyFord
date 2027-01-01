import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { z } from "zod";
import { recordPageView } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  path: z.string().min(1).max(512),
  referrer: z.string().max(512).optional(),
});

/**
 * Page-view beacon. The client posts one per real navigation. Geo comes from
 * Vercel's edge headers (x-vercel-ip-*) — NOT an analytics package — so visitor
 * location survives without any third-party script. The write runs in after()
 * so the beacon returns immediately and never blocks the UI.
 */
export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });

  const userAgent = req.headers.get("user-agent");
  const geo = {
    city: req.headers.get("x-vercel-ip-city"),
    region: req.headers.get("x-vercel-ip-country-region"),
    country: req.headers.get("x-vercel-ip-country"),
    latitude: req.headers.get("x-vercel-ip-latitude"),
    longitude: req.headers.get("x-vercel-ip-longitude"),
  };

  after(async () => {
    await recordPageView({
      path: parsed.data.path,
      referrer: parsed.data.referrer ?? null,
      userAgent,
      geo: {
        city: geo.city ? decodeURIComponent(geo.city) : null,
        region: geo.region,
        country: geo.country,
        latitude: geo.latitude,
        longitude: geo.longitude,
      },
    });
  });

  return NextResponse.json({ ok: true });
}
