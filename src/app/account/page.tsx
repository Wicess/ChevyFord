import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL } from "@/lib/constants";
import { TrackOrderForm } from "@/components/account/track-order-form";

// Utility page, not a search target.
export const metadata: Metadata = {
  title: "Track Your Order",
  robots: { index: false, follow: true },
};

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <h1 className="font-display text-3xl font-bold uppercase tracking-wide">Track your order</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Enter your order number to see its status, payment details, and tracking. You can find it in
        your order confirmation email.
      </p>

      <div className="mt-6 rounded-lg border border-border bg-card p-5">
        <TrackOrderForm />
      </div>

      <p className="mt-6 text-sm text-muted-foreground">
        Can&apos;t find your order number? Email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent hover:underline">
          {CONTACT_EMAIL}
        </a>{" "}
        or use the chat button and we&apos;ll help.
      </p>

      <p className="mt-8 text-center">
        <Link href="/parts" className="text-sm font-medium text-primary hover:underline">
          Continue shopping →
        </Link>
      </p>
    </div>
  );
}
