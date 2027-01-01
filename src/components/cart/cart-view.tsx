"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { Minus, Plus, Trash2, ShoppingCart, Truck } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { SHIPPING_RATES } from "@/lib/constants";
import {
  readCart,
  subscribeCart,
  updateQty,
  removeFromCart,
  cartSubtotalCents,
  type CartItem,
} from "@/lib/cart-store";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";

function estimateShipping(subtotal: number): number {
  if (subtotal === 0) return 0;
  if (subtotal >= SHIPPING_RATES.free_threshold_cents) return 0;
  return SHIPPING_RATES.standard_cents;
}

export function CartView() {
  const [items, setItems] = React.useState<CartItem[] | null>(null);

  React.useEffect(() => {
    setItems(readCart());
    return subscribeCart(() => setItems(readCart()));
  }, []);

  if (items === null) {
    return <div className="container py-16 text-center text-muted-foreground">Loading cart…</div>;
  }

  if (items.length === 0) {
    return (
      <div className="container flex flex-col items-center justify-center py-24 text-center">
        <ShoppingCart className="mb-4 h-12 w-12 text-muted-foreground" />
        <h1 className="font-display text-2xl font-bold uppercase">Your cart is empty</h1>
        <p className="mt-2 max-w-sm text-muted-foreground">
          Find parts for your Corvette or Ford and they&apos;ll show up here.
        </p>
        <div className="mt-6 flex gap-3">
          <Button asChild><Link href="/#find">Shop by vehicle</Link></Button>
          <Button asChild variant="outline"><Link href="/parts">Browse all parts</Link></Button>
        </div>
      </div>
    );
  }

  const subtotal = cartSubtotalCents(items);
  const shipping = estimateShipping(subtotal);
  const total = subtotal + shipping;

  return (
    <div className="container py-8 md:py-10">
      <PageHeader eyebrow="Your order" title="Your Cart" className="mb-7" />

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        {/* Items */}
        <ul className="divide-y divide-border rounded-lg border border-border">
          {items.map((item) => (
            <li key={item.slug} className="flex gap-4 p-4">
              <Link
                href={`/parts/${item.slug}`}
                className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md border border-border bg-muted"
              >
                {item.image ? (
                  <Image src={item.image} alt={item.name} fill sizes="80px" className="object-cover" />
                ) : null}
              </Link>

              <div className="flex min-w-0 flex-1 flex-col">
                <Link href={`/parts/${item.slug}`} className="line-clamp-2 text-sm font-medium hover:text-primary">
                  {item.name}
                </Link>
                <span className="mt-0.5 text-sm text-muted-foreground">
                  {formatPrice(item.priceCents)} each
                </span>

                <div className="mt-auto flex items-center justify-between pt-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 items-center rounded-md border border-input">
                      <button
                        type="button"
                        onClick={() => updateQty(item.slug, Math.max(1, item.qty - 1))}
                        disabled={item.qty <= 1}
                        className="flex h-full w-9 items-center justify-center text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center font-mono text-sm tabular-nums">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.slug, item.qty + 1)}
                        className="flex h-full w-9 items-center justify-center text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                        disabled={item.qty >= (item.maxStock || Infinity)}
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {item.maxStock > 0 && item.qty >= item.maxStock && (
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {item.maxStock === 1 ? "Only 1 available" : `Max ${item.maxStock}`}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.slug)}
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>

              <div className="shrink-0 text-right font-display font-bold">
                {formatPrice(item.priceCents * item.qty)}
              </div>
            </li>
          ))}
        </ul>

        {/* Summary */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-lg border border-border bg-card p-5">
            <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">
              Order summary
            </h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="font-medium">{formatPrice(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <Truck className="h-3.5 w-3.5 text-primary" /> Shipping (flat rate)
                </dt>
                <dd className="font-medium">{shipping === 0 ? "—" : formatPrice(shipping)}</dd>
              </div>
            </dl>

            <p className="mt-3 flex items-center gap-1.5 rounded-md bg-accent px-3 py-2 text-xs text-muted-foreground">
              <Truck className="h-3.5 w-3.5 text-primary" />
              $30 flat-rate shipping to all 50 states
            </p>

            <div className="mt-4 flex justify-between border-t border-border pt-4">
              <span className="font-display text-base font-bold">Total</span>
              <span className="font-display text-base font-bold">{formatPrice(total)}</span>
            </div>

            <Button asChild size="lg" className="mt-5 w-full">
              <Link href="/checkout">Proceed to checkout</Link>
            </Button>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Taxes reconciled at fulfillment · Ships to all 50 states
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
