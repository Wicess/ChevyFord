import "server-only";
import { db } from "@/lib/db";

export type PublicReview = {
  id: string;
  authorName: string;
  rating: number;
  title: string | null;
  body: string | null;
  createdAt: Date;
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
  const reviews = await db.review.findMany({
    where: { partId, status: "APPROVED" },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, authorName: true, rating: true, title: true, body: true, createdAt: true },
  });
  const count = reviews.length;
  const average = count ? reviews.reduce((n, r) => n + r.rating, 0) / count : 0;
  return { reviews, count, average: Math.round(average * 10) / 10 };
}
