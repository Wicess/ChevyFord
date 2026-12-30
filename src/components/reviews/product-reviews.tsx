import { Star } from "lucide-react";
import type { ReviewSummary } from "@/lib/reviews";

function Stars({ n, className }: { n: number; className?: string }) {
  return (
    <span className={`inline-flex ${className ?? ""}`} aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={
            i <= Math.round(n)
              ? "h-3.5 w-3.5 fill-foreground text-foreground"
              : "h-3.5 w-3.5 text-muted-foreground/40"
          }
        />
      ))}
    </span>
  );
}

export function ProductReviews({
  summary,
}: {
  partSlug?: string;
  summary: ReviewSummary;
}) {
  const { reviews, count, average } = summary;
  if (count === 0) return null;

  return (
    <section className="mt-10 border-t border-border pt-8" id="reviews">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 font-display text-lg font-semibold uppercase tracking-[0.06em]"><span className="h-2 w-2 bg-primary" aria-hidden />Reviews</h2>
        <div className="flex items-center gap-2 text-sm">
            <Stars n={average} />
            <span className="font-medium tabular-nums">{average.toFixed(1)}</span>
            <span className="text-muted-foreground">
              ({count} review{count === 1 ? "" : "s"})
            </span>
        </div>
      </div>

      <ul className="mt-4 divide-y divide-border">
        {reviews.map((r) => (
          <li key={r.id} className="py-4">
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

    </section>
  );
}
