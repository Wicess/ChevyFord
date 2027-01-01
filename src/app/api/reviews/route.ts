import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { alertOwner } from "@/lib/alerts";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";
import { loadReviewableOrder } from "@/lib/review-order";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  partSlug: z.string().min(1).max(200),
  authorName: z.string().trim().min(1).max(80),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().max(2000).optional(),
});

/** Buyer review from the in-chat rating card / review link: one rating for the
 *  whole paid order, saved under each part in it. */
const orderSchema = z.object({
  token: z.string().min(10).max(2000),
  reviews: z
    .array(
      z.object({
        partId: z.string().min(1).max(64),
        rating: z.number().int().min(1).max(5),
        body: z.string().max(1000).optional().default(""),
      }),
    )
    .min(1)
    .max(30),
});

/**
 * "Jordan Smith" → "Jordan S." — enough to read as a real person without
 * publishing a buyer's full name. Parts with no letters or that are email
 * addresses are dropped. The Verified buyer badge sits beside the name.
 */
function publicName(full: string | null | undefined): string {
  const parts = (full ?? "")
    .trim()
    .split(/\s+/)
    .filter((p) => /\p{L}/u.test(p) && !p.includes("@"));
  if (!parts.length) return "Customer";
  const first = parts[0].charAt(0).toUpperCase() + parts[0].slice(1).toLowerCase();
  return parts[1] ? `${first} ${parts[1].charAt(0).toUpperCase()}.` : first;
}

/**
 * Verified path: only parts that were actually in that paid order can be
 * reviewed, so every one is a verified purchase. Re-submitting updates the
 * same review (one per part per order) and sends it back to PENDING — nothing
 * goes public until the owner approves it.
 */
async function submitOrderReview(raw: unknown) {
  const parsed = orderSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid review" }, { status: 400 });
  const order = await loadReviewableOrder(parsed.data.token);
  if (!order) return NextResponse.json({ ok: false, error: "This review link has expired." }, { status: 403 });

  const buyer = await db.order.findUnique({
    where: { id: order.orderId },
    select: { userId: true, shipFullName: true, user: { select: { name: true } } },
  });
  const name = publicName(buyer?.shipFullName || buyer?.user?.name);
  const inOrder = new Map(order.items.map((i) => [i.partId, i.title]));

  let saved = 0;
  let rating = 0;
  for (const r of parsed.data.reviews) {
    if (!inOrder.has(r.partId)) continue;
    const body = r.body.trim() || null;
    await db.review.upsert({
      where: { orderId_partId: { orderId: order.orderId, partId: r.partId } },
      update: { rating: r.rating, body, status: "PENDING" },
      create: {
        orderId: order.orderId,
        partId: r.partId,
        userId: buyer?.userId ?? null,
        authorName: name,
        rating: r.rating,
        body,
        isVerified: true,
        status: "PENDING",
      },
    });
    rating = r.rating;
    saved++;
  }
  if (!saved) return NextResponse.json({ ok: false, error: "Nothing to review." }, { status: 400 });

  after(async () => {
    await alertOwner({
      title: `New buyer review · ${rating}★ · order ${order.number}`,
      message: `From ${name} (verified buyer). Approve or reject it.`,
      tags: ["star"],
      priority: 3,
      path: "/admin/reviews",
    });
  });
  return NextResponse.json({ ok: true, saved });
}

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
  if (raw && typeof raw === "object" && "token" in raw) return submitOrderReview(raw);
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
      message: `From ${authorName}. Approve or reject it.`,
      tags: ["star"],
      priority: 3,
      path: "/admin/reviews",
    });
  });

  return NextResponse.json({ ok: true });
}
