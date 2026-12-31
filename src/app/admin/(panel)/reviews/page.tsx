import { Star } from "lucide-react";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { PageHeader, StatusPill } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { moderateReviewAction, deleteReviewAction } from "./actions";

export const dynamic = "force-dynamic";

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex" aria-label={`${n} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={i <= n ? "h-4 w-4 fill-amber-400 text-amber-400" : "h-4 w-4 text-muted-foreground/40"}
        />
      ))}
    </span>
  );
}

export default async function ReviewsPage() {
  await requirePath("/admin/reviews");
  const reviews = await db.review.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 200,
    include: { part: { select: { name: true, slug: true } } },
  });

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Reviews"
        subtitle="Nothing shows on the storefront until you approve it."
      />

      {reviews.length === 0 ? (
        <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
          No reviews yet.
        </p>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div key={r.id} className="rounded-lg border bg-card p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Stars n={r.rating} />
                  <StatusPill status={r.status} />
                </div>
                <span className="text-xs text-muted-foreground">
                  {r.createdAt.toLocaleDateString("en-US")}
                </span>
              </div>
              {r.title ? <p className="font-medium">{r.title}</p> : null}
              {r.body ? <p className="mt-0.5 text-sm text-muted-foreground">{r.body}</p> : null}
              <p className="mt-1 text-xs text-muted-foreground">
                — {r.authorName}
                {r.part ? ` · ${r.part.name}` : ""}
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {r.status !== "APPROVED" ? (
                  <form action={moderateReviewAction}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="status" value="APPROVED" />
                    <Button type="submit" size="sm">Approve</Button>
                  </form>
                ) : null}
                {r.status !== "REJECTED" ? (
                  <form action={moderateReviewAction}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="status" value="REJECTED" />
                    <Button type="submit" size="sm" variant="outline">Reject</Button>
                  </form>
                ) : null}
                <form action={deleteReviewAction}>
                  <input type="hidden" name="id" value={r.id} />
                  <Button type="submit" size="sm" variant="ghost" className="text-destructive">
                    Delete
                  </Button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
