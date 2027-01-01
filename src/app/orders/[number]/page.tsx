import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Package } from "lucide-react";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import { offeredRailsForSubtotal } from "@/lib/payment-methods";
import { type InstructionSnapshot, RAIL_FROM_ENUM, railLabel, isManualRail } from "@/lib/payment-rails";
import { createOrderLoginToken } from "@/lib/order-login";
import { PaymentPanel } from "@/components/checkout/payment-panel";

export const metadata: Metadata = {
  title: "Order Confirmation",
  robots: { index: false, follow: false },
};

// Order state changes as the buyer picks a rail and uploads proof — always
// render live, never from a cache.
export const dynamic = "force-dynamic";

type Params = { number: string };

function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!domain) return email;
  const shown = name.slice(0, 2);
  return `${shown}${"•".repeat(Math.max(1, name.length - 2))}@${domain}`;
}

export default async function OrderPage({ params }: { params: Promise<Params> }) {
  const { number } = await params;
  const order = await db.order.findUnique({
    where: { number },
    include: { items: true },
  });
  if (!order) notFound();

  const needsRail =
    order.paymentDetailsState === "AWAITING_DETAILS" ||
    order.paymentDetailsState === "REJECTED";
  const offeredRails = needsRail ? await offeredRailsForSubtotal(order.subtotalCents) : [];
  const snapshot = (order.paymentInstructions as unknown as InstructionSnapshot | null) ?? null;
  // The method the buyer already chose (waiting on the owner to send details).
  const chosenRailKey = order.rail ? RAIL_FROM_ENUM[order.rail] ?? null : null;
  const chosenRailLabel =
    chosenRailKey && isManualRail(chosenRailKey) ? railLabel(chosenRailKey) : null;
  // One-click, passwordless access to the full account for this buyer's email.
  const accountLoginUrl = `/account/login?token=${encodeURIComponent(createOrderLoginToken(order.email))}`;

  return (
    <div className="container max-w-2xl py-10 md:py-14">
      <div className="flex flex-col items-center text-center">
        <CheckCircle2 className="h-12 w-12 text-emerald-600" />
        <h1 className="mt-4 font-display text-display-md font-bold uppercase">Order placed</h1>
        <p className="mt-2 text-muted-foreground">
          Thanks! Your order <span className="font-mono font-semibold text-foreground">{order.number}</span>{" "}
          is in. A confirmation is on its way to{" "}
          <span className="font-medium text-foreground">{maskEmail(order.email)}</span>.
        </p>
      </div>

      {/* Payment */}
      <div className="mt-8">
        <PaymentPanel
          orderNumber={order.number}
          state={order.paymentDetailsState}
          offeredRails={offeredRails}
          snapshot={snapshot}
          proofImageUrl={order.proofImageUrl}
          chosenRailLabel={chosenRailLabel}
          totalCents={order.totalCents}
        />
      </div>

      {/* Items */}
      <div className="mt-6 rounded-lg border border-border">
        <div className="flex items-center gap-2 border-b border-border px-5 py-3">
          <Package className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">
            Order details
          </h2>
        </div>
        <ul className="divide-y divide-border">
          {order.items.map((it) => (
            <li key={it.id} className="flex items-start justify-between gap-4 px-5 py-3 text-sm">
              <span className="text-foreground">
                {it.name} <span className="font-mono text-muted-foreground">×{it.quantity}</span>
              </span>
              <span className="shrink-0 font-medium">
                {formatPrice(it.priceCents * it.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <dl className="space-y-2 border-t border-border px-5 py-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd>{formatPrice(order.subtotalCents)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Shipping</dt>
            <dd>{order.shippingCents === 0 ? "Free" : formatPrice(order.shippingCents)}</dd>
          </div>
          <div className="flex justify-between border-t border-border pt-2 font-display text-base font-bold">
            <dt>Total</dt>
            <dd>{formatPrice(order.totalCents)}</dd>
          </div>
        </dl>
      </div>

      {order.shipCity && order.shipState && (
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Shipping to {order.shipCity}, {order.shipState}
        </p>
      )}

      <div className="mt-6 flex flex-col items-center gap-3">
        <a
          href={`/orders/${order.number}/invoice`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-medium text-primary hover:underline"
        >
          View / download invoice
        </a>
        <Link href={accountLoginUrl} className="text-sm font-medium text-primary hover:underline">
          Access your account &amp; all orders
        </Link>
        <Link href="/parts" className="text-sm font-medium text-muted-foreground hover:text-foreground hover:underline">
          Continue shopping →
        </Link>
      </div>
    </div>
  );
}
