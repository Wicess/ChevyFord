"use client";

import { useState } from "react";
import { Check, Loader2, Star } from "lucide-react";
import { toast } from "sonner";

export type ReviewItem = { partId: string; title: string; imageUrl: string | null };

/**
 * ONE rating + ONE written review for the whole order — ported from WHAM, so a
 * buyer with several items isn't asked to rate each one. It covers the parts
 * and the buying experience together (ordering, paying, delivery). Saved under
 * every part in the order, so it shows on each part page once approved.
 *
 * Deliberately bare: a heading, the stars, a box, Submit — no
 * parts list. Used full-size on /review/[token] and `compact` inside the chat. Everything
 * submitted is held for the owner's approval.
 */
export function ReviewForm({
  token,
  items,
  existing,
  compact = false,
  submitted = false,
}: {
  token: string;
  items: ReviewItem[];
  existing: { partId: string; rating: number; body: string | null }[];
  compact?: boolean;
  /** Already reviewed — the chat card collapses to its thank-you line. */
  submitted?: boolean;
}) {
  const [rating, setRating] = useState(existing[0]?.rating ?? 0);
  const [body, setBody] = useState(existing[0]?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(submitted);

  async function submit() {
    if (!rating) {
      toast.error("Tap the stars to rate your order.");
      return;
    }
    setBusy(true);
    try {
      const text = body.trim();
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          reviews: items.map((i) => ({ partId: i.partId, rating, body: text })),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast.error(data?.error ?? "Couldn't save your review — try again.");
        return;
      }
      setDone(true);
    } catch {
      toast.error("Couldn't save your review — try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done && compact) {
    return (
      <p className="flex items-center gap-2 px-4 py-3 text-sm font-semibold text-emerald-700">
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
          <Check className="size-3" />
        </span>
        Thanks for the review
      </p>
    );
  }

  if (done) {
    return (
      <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <span className="mx-auto grid size-10 place-items-center rounded-full bg-emerald-500 text-white">
          <Check className="size-5" />
        </span>
        <p className="mt-3 text-lg font-bold text-foreground">Thanks for the review</p>
      </div>
    );
  }

  return (
    <div className={compact ? "space-y-3 px-4 py-3" : "mt-6 space-y-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-5"}>
      <p className={`font-bold text-foreground ${compact ? "text-sm" : "text-base"}`}>⭐ Rate your parts and your order</p>

      <div className="flex gap-1" role="radiogroup" aria-label="Rate your order">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n === 1 ? "" : "s"}`}
            onClick={() => setRating(n)}
            className={`grid place-items-center rounded-lg transition-transform active:scale-90 ${compact ? "size-9" : "size-11"}`}
          >
            <Star
              className={`${compact ? "size-7" : "size-8"} ${n <= rating ? "fill-brand-gold text-brand-gold" : "text-muted-foreground/40"}`}
              strokeWidth={1.75}
            />
          </button>
        ))}
      </div>

      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value.slice(0, 1000))}
        rows={3}
        placeholder="How do they fit and perform? (optional)"
        className="w-full resize-y rounded-xl border border-input bg-transparent px-3 py-2.5 text-base outline-none focus-visible:ring-1 focus-visible:ring-ring sm:text-sm"
      />

      <button
        type="button"
        onClick={submit}
        disabled={busy}
        className={`flex w-full items-center ${compact ? "h-10" : "h-12"} justify-center gap-2 rounded-full bg-primary text-sm font-bold text-primary-foreground transition-[background-color,transform] duration-150 hover:bg-primary/90 active:scale-[0.98] disabled:opacity-60`}
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : null}
        Submit review
      </button>
    </div>
  );
}
