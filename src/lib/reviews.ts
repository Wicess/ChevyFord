import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";

/** Cache tags — approving/deleting a review busts these (see admin actions). */
export const REVIEWS_TAG = "reviews";
export const reviewsPartTag = (partId: string) => `reviews:${partId}`;
const REVIEWS_TTL = 300;

export type PublicReview = {
  id: string;
  authorName: string;
  rating: number;
  title: string | null;
  body: string | null;
  /** Left from a confirmed-paid order's rating card — a proven purchase. */
  isVerified: boolean;
  /** ISO string — this read is cached, and `unstable_cache` JSON-serializes
   *  Dates, so we normalize here (never expose a Date that becomes a string
   *  on a cache hit). Consumers format with `new Date(createdAt)`. */
  createdAt: string;
};

export type ReviewSummary = {
  reviews: PublicReview[];
  count: number;
  average: number; // 0 when no reviews
};

/** Approved reviews for a part + their aggregate. Only APPROVED reviews are
 *  ever public (owner-moderated in /admin/reviews), so ratings on the page and
 *  in schema always reflect real, vetted feedback. */
export async function getPartReviews(partId: string): Promise<ReviewSummary> {
  // Cached so a product view doesn't wake Neon on every hit; busted on moderate/
  // delete, with the TTL as the safety net for out-of-band changes.
  return unstable_cache(
    async () => {
      const rows = await db.review.findMany({
        where: { partId, status: "APPROVED" },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          authorName: true,
          rating: true,
          title: true,
          body: true,
          isVerified: true,
          createdAt: true,
        },
      });
      const reviews: PublicReview[] = rows.map((r) => ({
        id: r.id,
        authorName: r.authorName,
        rating: r.rating,
        title: r.title,
        body: r.body,
        isVerified: r.isVerified,
        createdAt: r.createdAt.toISOString(),
      }));
      const count = reviews.length;
      const average = count ? reviews.reduce((n, r) => n + r.rating, 0) / count : 0;
      return { reviews, count, average: Math.round(average * 10) / 10 };
    },
    ["getPartReviews", partId],
    { tags: [REVIEWS_TAG, reviewsPartTag(partId)], revalidate: REVIEWS_TTL },
  )();
}
