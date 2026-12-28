import { Star } from "lucide-react";
import type { ReviewSummary } from "@/lib/reviews";
import { ReviewForm } from "./review-form";

function Stars({ n, className }: { n: number; className?: string }) {
  return (
    <span className={`inline-flex ${className ?? ""}`} aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={
            i <= Math.round(n)
              ? "h-4 w-4 fill-accent text-accent"
              : "h-4 w-4 text-muted-foreground/40"
          }
        />
      ))}
    </span>
  );
}

export function ProductReviews({
  partSlug,
  summary,
}: {
  partSlug: string;
  summary: ReviewSummary;
}) {
  const { reviews, count, average } = summary;

  return (
    <section className="mt-14 max-w-3xl" id="reviews">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold uppercase">Reviews</h2>
        {count > 0 ? (
          <div className="flex items-center gap-2 text-sm">
            <Stars n={average} />
            <span className="font-medium tabular-nums">{average.toFixed(1)}</span>
            <span className="text-muted-foreground">
              ({count} review{count === 1 ? "" : "s"})
            </span>
          </div>
        ) : null}
      </div>

      {count === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No reviews yet. Bought this part? Be the first to review it.
        </p>
      ) : (
        <ul className="mt-5 space-y-4">
          {reviews.map((r) => (
            <li key={r.id} className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <Stars n={r.rating} />
                <span className="text-xs text-muted-foreground">
                  {new Date(r.createdAt).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </div>
              {r.title ? <p className="mt-2 font-medium">{r.title}</p> : null}
              {r.body ? (
                <p className="mt-1 text-sm leading-relaxed text-foreground/90">{r.body}</p>
              ) : null}
              <p className="mt-2 text-xs text-muted-foreground">— {r.authorName}</p>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 rounded-lg border border-border bg-card p-5">
        <h3 className="font-display text-base font-bold uppercase">Write a review</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Reviews are checked before they appear.
        </p>
        <ReviewForm partSlug={partSlug} />
      </div>
    </section>
  );
}
