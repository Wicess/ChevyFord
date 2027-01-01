import "server-only";
import { db } from "@/lib/db";
import { signReviewToken, verifyReviewToken } from "@/lib/order-login";
import { postShopMessage } from "@/lib/chat";
import type { ReviewItem } from "@/components/reviews/order-review-form";

export type ReviewableOrder = {
  orderId: string;
  number: string;
  items: ReviewItem[];
  existing: { partId: string; rating: number; body: string | null }[];
};

/**
 * Resolve a review token to the order it may review: the order must exist,
 * match the token's email, be paid and not cancelled/refunded. Shared by the
 * /review/[token] page, the in-chat rating card and the submit route, so all
 * three apply the same rule (ported from WHAM).
 */
export async function loadReviewableOrder(token: string): Promise<ReviewableOrder | null> {
  const v = verifyReviewToken(token);
  if (!v) return null;
  const order = await db.order.findUnique({
    where: { number: v.number },
    select: {
      id: true,
      number: true,
      email: true,
      paymentDetailsState: true,
      status: true,
      items: { select: { partId: true, name: true, imageUrl: true, part: { select: { active: true } } } },
    },
  });
  if (
    !order ||
    order.email.toLowerCase() !== v.email ||
    order.paymentDetailsState !== "PAID" ||
    order.status === "CANCELLED" ||
    order.status === "REFUNDED"
  ) {
    return null;
  }

  // One row per part (an order can hold the same part twice); parts since
  // deleted or pulled from the catalog can't carry a review.
  const seen = new Set<string>();
  const items: ReviewItem[] = [];
  for (const it of order.items) {
    if (!it.partId || seen.has(it.partId) || !it.part?.active) continue;
    seen.add(it.partId);
    items.push({ partId: it.partId, title: it.name.replace(/\s+/g, " ").trim(), imageUrl: it.imageUrl });
  }
  const rows = await db.review.findMany({
    where: { orderId: order.id },
    select: { partId: true, rating: true, body: true },
  });
  const existing = rows.flatMap((r) => (r.partId ? [{ partId: r.partId, rating: r.rating, body: r.body }] : []));
  return { orderId: order.id, number: order.number, items, existing };
}

/**
 * Post the rating card into the buyer's chat — once per order, right after the
 * order is confirmed paid. Orders paid before this existed are never sent one
 * (same rule as WHAM: never ask past orders). Best-effort: a failure here must
 * never touch the payment confirmation that triggered it.
 */
export async function sendReviewCard(orderId: string): Promise<void> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: {
      number: true,
      email: true,
      sessionId: true,
      paymentDetailsState: true,
      reviewRequestSentAt: true,
      shipFullName: true,
      user: { select: { name: true } },
    },
  });
  if (!order || !order.email || order.paymentDetailsState !== "PAID" || order.reviewRequestSentAt) return;
  // Stamp first, so two near-simultaneous confirmations can't both post a card.
  const claimed = await db.order.updateMany({
    where: { id: orderId, reviewRequestSentAt: null },
    data: { reviewRequestSentAt: new Date() },
  });
  if (!claimed.count) return;
  try {
    await postShopMessage({
      email: order.email,
      sessionId: order.sessionId,
      name: order.user?.name ?? order.shipFullName ?? null,
      body: `[[review:${signReviewToken(order.number, order.email)}]]`,
      sender: "SYSTEM",
    });
  } catch (err) {
    // Release the claim so a later confirmation can retry.
    await db.order.update({ where: { id: orderId }, data: { reviewRequestSentAt: null } }).catch(() => {});
    throw err;
  }
}
