import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { alertOwner } from "@/lib/alerts";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";
import { SITE_URL } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  partSlug: z.string().min(1).max(200),
  authorName: z.string().trim().min(1).max(80),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().max(2000).optional(),
});

/** Submit a product review. Always created PENDING — nothing is public until
 *  the owner approves it in /admin/reviews (no fabricated ratings). */
export async function POST(req: NextRequest) {
  const ip = await getClientIp().catch(() => "unknown");
  const limit = await enforceRateLimit({
    name: "review-submit",
    identifier: `ip:${ip}`,
    requests: 5,
    window: "1 h",
  });
  if (!limit.success) {
    return NextResponse.json({ error: "Please wait before submitting another review." }, { status: 429 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please add a name and a 1–5 star rating." }, { status: 400 });
  }
  const { partSlug, authorName, rating, title, body } = parsed.data;

  const part = await db.part.findUnique({ where: { slug: partSlug }, select: { id: true, name: true } });
  if (!part) return NextResponse.json({ error: "Part not found." }, { status: 404 });

  await db.review.create({
    data: { partId: part.id, authorName, rating, title: title || null, body: body || null, status: "PENDING" },
  });

  after(async () => {
    await alertOwner({
      title: `New review · ${rating}★ · ${part.name}`,
      message: `From ${authorName}. Approve or reject it.\n${SITE_URL}/admin/reviews`,
      tags: ["star"],
      priority: 3,
    });
  });

  return NextResponse.json({ ok: true });
}
