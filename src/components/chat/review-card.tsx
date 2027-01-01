"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ReviewForm, type ReviewItem } from "@/components/reviews/order-review-form";

type Loaded = {
  items: ReviewItem[];
  existing: { partId: string; rating: number; body: string | null }[];
  submitted: boolean;
};

/**
 * The rating card a buyer gets in chat after their order is confirmed — stars
 * per item with a review box under them. Once sent it shrinks to a thank-you
 * line. Rendered from a `[[review:TOKEN]]` message; the token is the same
 * signed order token the emailed review link uses.
 */
export function ChatReviewCard({ token }: { token: string }) {
  const [state, setState] = useState<Loaded | "loading" | "gone">("loading");

  useEffect(() => {
    let alive = true;
    fetch(`/api/reviews/order?token=${encodeURIComponent(token)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive) return;
        setState(d?.ok && d.items.length ? d : "gone");
      })
      .catch(() => alive && setState("gone"));
    return () => {
      alive = false;
    };
  }, [token]);

  if (state === "loading") {
    return (
      <div className="flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading…
      </div>
    );
  }
  if (state === "gone") {
    return <p className="px-4 py-3 text-sm text-muted-foreground">This rating request has expired.</p>;
  }
  return (
    <div className="w-[min(280px,72vw)]">
      <ReviewForm token={token} items={state.items} existing={state.existing} submitted={state.submitted} compact />
    </div>
  );
}
