import { NextResponse } from "next/server";
import { loadReviewableOrder } from "@/lib/review-order";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/reviews/order?token=… — what the in-chat rating card needs: the
 * order's parts, any ratings already given, and whether it was already
 * submitted (so the card reopens as its thank-you line, not a fresh form).
 */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  const order = token ? await loadReviewableOrder(token) : null;
  if (!order) return NextResponse.json({ ok: false }, { status: 404 });
  return NextResponse.json({
    ok: true,
    items: order.items,
    existing: order.existing,
    submitted: order.existing.length > 0,
  });
}
