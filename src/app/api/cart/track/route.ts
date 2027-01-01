import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import type { CartEventType } from "@prisma/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  type: z.enum(["ADD", "REMOVE", "QTY_CHANGE", "CLEAR", "CHECKOUT_STARTED"]),
  slug: z.string().max(200).optional(),
  title: z.string().max(200).optional(),
  priceCents: z.number().int().nonnegative().optional(),
  quantity: z.number().int().optional(),
  itemCount: z.number().int().nonnegative().optional(),
  subtotalCents: z.number().int().nonnegative().optional(),
  referer: z.string().max(512).optional(),
});

/**
 * Cart activity beacon. The storefront posts one per cart mutation. Geo comes
 * from Vercel edge headers (x-vercel-ip-*). The write runs in after() so the
 * beacon returns immediately and never blocks the UI. Session is the anonymous
 * amp_sid cookie — the same id analytics/chat stitch by.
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
  const d = parsed.data;

  const sessionId = req.cookies.get("amp_sid")?.value ?? null;
  const userAgent = req.headers.get("user-agent");
  const city = req.headers.get("x-vercel-ip-city");
  const region = req.headers.get("x-vercel-ip-country-region");
  const country = req.headers.get("x-vercel-ip-country");

  // Resolve the part id from the slug (best-effort — events are kept even if the
  // part is later removed, so partId is nullable).
  after(async () => {
    try {
      let partId: string | null = null;
      if (d.slug) {
        const part = await db.part.findUnique({ where: { slug: d.slug }, select: { id: true } });
        partId = part?.id ?? null;
      }
      await db.cartEvent.create({
        data: {
          type: d.type as CartEventType,
          sessionId,
          partId,
          title: d.title ?? null,
          priceCents: d.priceCents ?? null,
          quantity: d.quantity ?? null,
          itemCount: d.itemCount ?? null,
          subtotalCents: d.subtotalCents ?? null,
          city: city ? decodeURIComponent(city) : null,
          region,
          country,
          userAgent,
          referer: d.referer ?? null,
        },
      });
      // Touching the cart is a human signal; count it on the visitor too.
      if (sessionId) {
        await db.visitor.updateMany({ where: { sessionId }, data: { cartEvents: { increment: 1 }, isBot: false } });
      }
    } catch {
      /* best-effort analytics */
    }
  });

  return NextResponse.json({ ok: true });
}
