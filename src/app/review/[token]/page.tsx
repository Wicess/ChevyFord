import type { Metadata } from "next";
import Link from "next/link";
import { loadReviewableOrder } from "@/lib/review-order";
import { ReviewForm } from "@/components/reviews/order-review-form";

export const dynamic = "force-dynamic";

// A private, per-order page — never in search results.
export const metadata: Metadata = {
  title: "Rate your order",
  robots: { index: false, follow: false },
};

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const order = await loadReviewableOrder(token);

  if (!order) {
    return (
      <div className="container flex min-h-[60vh] items-center justify-center py-12">
        <div className="max-w-sm text-center">
          <h1 className="text-xl font-bold text-foreground">This review link isn&rsquo;t active</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            It may have expired. Message us in the chat and we&rsquo;ll send you a fresh one.
          </p>
          <Link href="/" className="mt-5 inline-flex text-sm font-bold text-primary hover:underline">
            Back to the shop →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-xl py-8 sm:py-12">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Order {order.number}</p>
      <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">How was your order?</h1>
      <ReviewForm token={token} items={order.items} existing={order.existing} />
    </div>
  );
}
