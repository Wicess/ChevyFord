"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Minus, Plus, Trash2, ShoppingCart, ShoppingBag, Truck, ArrowRight } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { SHIPPING_RATES } from "@/lib/constants";
import {
  readCart,
  subscribeCart,
  updateQty,
  removeFromCart,
  cartSubtotalCents,
  cartCount,
  type CartItem,
} from "@/lib/cart-store";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetClose,
} from "@/components/ui/sheet";

/** Flat-rate shipping — a single $30 fee on every order (empty cart = $0). */
function shippingCents(subtotal: number) {
  return subtotal > 0 ? SHIPPING_RATES.standard_cents : 0;
}

/**
 * The slide-in cart. The header shows a cart button that opens this drawer; it
 * also opens automatically when something is added to the cart ("amp-cart-open"
 * event). Quantities, removal and totals are live; checkout re-prices on the
 * server. Display-only money — never trusted for the final charge.
 */
export function CartDrawer() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<CartItem[]>([]);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    setItems(readCart());
    const unsub = subscribeCart(() => setItems(readCart()));
    const onOpen = () => setOpen(true);
    window.addEventListener("amp-cart-open", onOpen);
    return () => {
      unsub();
      window.removeEventListener("amp-cart-open", onOpen);
    };
  }, []);

  const count = mounted ? cartCount(items) : 0;
  const subtotal = cartSubtotalCents(items);
  const shipping = shippingCents(subtotal);
  const total = subtotal + shipping;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      {/* Trigger (badge) — not using SheetTrigger so it can also respond to events */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={count > 0 ? `Cart, ${count} item${count === 1 ? "" : "s"}` : "Cart"}
        className="relative inline-flex h-11 w-11 items-center justify-center rounded-md text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ShoppingCart className="h-5 w-5" />
        {count > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      <SheetContent
        side="right"
        className="flex w-[92%] max-w-md flex-col gap-0 border-l border-border bg-card p-0 text-card-foreground shadow-[-24px_0_60px_-30px_rgba(0,0,0,0.55)]"
      >
        <SheetHeader className="relative space-y-0 border-b border-border px-5 py-4 text-left">
          {/* Thin torch accent so the panel reads as site chrome, not a stock dialog */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,hsl(var(--primary)/0.65),transparent)]"
          />
          <SheetTitle className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-tight">
            <ShoppingBag className="h-5 w-5 text-primary" />
            Your cart
            {count > 0 && <span className="text-muted-foreground">({count})</span>}
          </SheetTitle>
          <SheetDescription className="sr-only">Items in your shopping cart</SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary">
              <ShoppingCart className="h-7 w-7 text-muted-foreground" />
            </div>
            <div>
              <p className="font-semibold">Your cart is empty</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Find parts that fit your exact vehicle.
              </p>
            </div>
            <SheetClose asChild>
              <Link
                href="/parts"
                className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-transform hover:-translate-y-px active:scale-[0.98]"
              >
                Browse the garage
              </Link>
            </SheetClose>
          </div>
        ) : (
          <>
            {/* Line items */}
            <ul className="flex-1 divide-y divide-border overflow-y-auto px-5">
              {items.map((it) => (
                <li
                  key={it.slug}
                  className="group/item -mx-2 flex gap-3 rounded-xl px-2 py-4 transition-colors hover:bg-muted/40"
                >
                  <Link
                    href={`/parts/${it.slug}`}
                    onClick={() => setOpen(false)}
                    className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-secondary ring-1 ring-border transition-transform group-hover/item:scale-[1.02]"
                  >
                    {it.image ? (
                      <Image src={it.image} alt={it.name} fill sizes="80px" className="object-cover" />
                    ) : (
                      <span className="flex h-full items-center justify-center text-muted-foreground">
                        <ShoppingCart className="h-5 w-5" />
                      </span>
                    )}
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link
                      href={`/parts/${it.slug}`}
                      onClick={() => setOpen(false)}
                      className="line-clamp-2 text-sm font-medium leading-snug hover:text-primary"
                    >
                      {it.name}
                    </Link>
                    <span className="mt-0.5 font-display text-base font-bold tabular-nums">
                      {formatPrice(it.priceCents)}
                    </span>

                    <div className="mt-auto flex items-center justify-between pt-2">
                      {/* Qty stepper */}
                      <div className="inline-flex items-center rounded-lg bg-secondary/50 ring-1 ring-inset ring-border">
                        <button
                          type="button"
                          onClick={() => updateQty(it.slug, Math.max(1, it.qty - 1))}
                          disabled={it.qty <= 1}
                          aria-label="Decrease quantity"
                          className="flex h-8 w-8 items-center justify-center rounded-l-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-semibold tabular-nums">{it.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateQty(it.slug, it.qty + 1)}
                          disabled={it.qty >= (it.maxStock || Infinity)}
                          aria-label="Increase quantity"
                          className="flex h-8 w-8 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(it.slug)}
                        aria-label={`Remove ${it.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Summary + actions */}
            <div className="border-t border-border bg-muted/30 px-5 py-4">
              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd className="font-semibold tabular-nums">{formatPrice(subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="flex items-center gap-1.5 text-muted-foreground">
                    <Truck className="h-3.5 w-3.5" /> Shipping (flat)
                  </dt>
                  <dd className="font-semibold tabular-nums">{formatPrice(shipping)}</dd>
                </div>
                <div className="mt-1 flex items-baseline justify-between border-t border-border pt-2 text-base">
                  <dt className="font-bold uppercase">Total</dt>
                  <dd className="font-display text-lg font-bold tabular-nums text-primary">{formatPrice(total)}</dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  router.push("/checkout");
                }}
                className="group mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold uppercase tracking-wide text-primary-foreground shadow-[0_14px_34px_-16px_hsl(var(--primary)/0.9)] transition-transform hover:-translate-y-px active:scale-[0.99]"
              >
                Checkout
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
              <SheetClose asChild>
                <Link
                  href="/cart"
                  className="mt-2 flex h-10 items-center justify-center rounded-full text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  View full cart
                </Link>
              </SheetClose>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
