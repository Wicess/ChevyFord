import Link from "next/link";
import { Star } from "lucide-react";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { moderateReviewAction, deleteReviewAction } from "./actions";

export const dynamic = "force-dynamic";

const STATUS_META = {
  PENDING: { label: "Waiting for approval", cls: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400" },
  APPROVED: { label: "Live", cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" },
  REJECTED: { label: "Rejected", cls: "bg-muted text-muted-foreground" },
} as const;

/**
 * Two kinds of review land here (layout ported from WHAM): buyer reviews from
 * the rating card sent in chat when an order is confirmed paid (verified), and
 * reviews written on a part page. Nothing shows on the storefront until it's
 * approved here — approving also feeds the part's star rating in Google.
 */
export default async function ReviewsPage() {
  await requirePath("/admin/reviews");
  const reviews = await db.review.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 300,
    select: {
      id: true,
      rating: true,
      title: true,
      body: true,
      authorName: true,
      status: true,
      isVerified: true,
      createdAt: true,
      orderId: true,
      order: { select: { number: true } },
      part: { select: { name: true, slug: true } },
    },
  });

  // An order review is one review saved under each part of the order — show it
  // once, listing every part it covers. Part-page reviews stand alone.
  type Row = (typeof reviews)[number] & { parts: { name: string; slug: string }[] };
  const cards: Row[] = [];
  const byOrder = new Map<string, Row>();
  for (const r of reviews) {
    const group = r.orderId ? byOrder.get(r.orderId) : undefined;
    if (group) {
      if (r.part) group.parts.push(r.part);
      continue;
    }
    const card = { ...r, parts: r.part ? [r.part] : [] };
    if (r.orderId) byOrder.set(r.orderId, card);
    cards.push(card);
  }
  const pending = cards.filter((r) => r.status === "PENDING").length;

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Star className="size-6 text-brand-torch" /> Reviews
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Buyer reviews come from the rating card sent in chat when you confirm an order as paid. Shoppers can also
          write one on a part page. Nothing appears on the site until you approve it — approved ratings show on the
          part page and give it star ratings in Google.
        </p>
        {pending ? (
          <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-brand-gold/40 bg-brand-gold/10 px-3 py-1 text-xs font-semibold text-foreground">
            <span className="size-1.5 rounded-full bg-brand-gold" aria-hidden />
            {pending} waiting for you
          </p>
        ) : null}
      </div>

      {cards.length === 0 ? (
        <div className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground">
          No reviews yet. They&rsquo;ll appear here as buyers rate their orders.
        </div>
      ) : (
        <ul className="space-y-3">
          {cards.map((r) => {
            const meta = STATUS_META[r.status];
            return (
              <li key={r.id} className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">
                      {r.parts.length ? (
                        r.parts.map((p, i) => (
                          <span key={p.slug}>
                            {i ? <span className="text-muted-foreground"> · </span> : null}
                            <Link href={`/parts/${p.slug}`} target="_blank" className="hover:text-brand-torch hover:underline">
                              {p.name}
                            </Link>
                          </span>
                        ))
                      ) : (
                        <span className="text-muted-foreground">Part removed</span>
                      )}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${r.isVerified ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" : "bg-muted text-muted-foreground"}`}
                      >
                        {r.isVerified ? (r.parts.length > 1 ? "Verified buyer · order review" : "Verified buyer") : "Part-page review"}
                      </span>
                      <span>{r.authorName}</span>
                      {r.order ? (
                        <>
                          <span aria-hidden>·</span>
                          <Link href={`/admin/orders/${r.order.number}`} className="font-medium hover:text-brand-torch hover:underline">
                            order {r.order.number}
                          </Link>
                        </>
                      ) : null}
                      <span aria-hidden>·</span>
                      <span>{r.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                    </p>
                  </div>
                  <span className={`order-first self-start whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold sm:order-none ${meta.cls}`}>{meta.label}</span>
                </div>
                <div className="mt-2 flex gap-0.5" aria-label={`${r.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`size-4 ${n <= r.rating ? "fill-brand-gold text-brand-gold" : "text-muted-foreground/30"}`}
                    />
                  ))}
                </div>
                {r.title ? <p className="mt-2 text-sm font-medium">{r.title}</p> : null}
                {r.body ? <p className="mt-1 text-sm leading-relaxed text-foreground/80">{r.body}</p> : null}

                <div className="mt-3 flex flex-wrap gap-2">
                  {r.status !== "APPROVED" ? (
                    <form action={moderateReviewAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value="APPROVED" />
                      <Button type="submit" size="sm">Approve</Button>
                    </form>
                  ) : (
                    <form action={moderateReviewAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value="PENDING" />
                      <Button type="submit" size="sm" variant="outline">Hide</Button>
                    </form>
                  )}
                  {r.status === "PENDING" ? (
                    <form action={moderateReviewAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value="REJECTED" />
                      <Button type="submit" size="sm" variant="outline">Reject</Button>
                    </form>
                  ) : null}
                  <form action={deleteReviewAction}>
                    <input type="hidden" name="id" value={r.id} />
                    <Button type="submit" size="sm" variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
                      Delete
                    </Button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
