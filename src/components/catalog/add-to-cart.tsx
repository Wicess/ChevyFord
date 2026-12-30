"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, Minus, Plus, ShoppingCart } from "lucide-react";
import { addToCart, type CartItem } from "@/lib/cart-store";
import { Button } from "@/components/ui/button";

export function AddToCart({
  item,
  inStock,
}: {
  item: Omit<CartItem, "qty">;
  inStock: boolean;
}) {
  const [qty, setQty] = React.useState(1);
  const [justAdded, setJustAdded] = React.useState(false);
  const max = item.maxStock || 1;
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function add() {
    addToCart(item, qty);
    // Pop the slide-in cart drawer, the same way adding does on WHAM.
    window.dispatchEvent(new Event("amp-cart-open"));
    toast.success(`Added to cart`, {
      description: item.name,
      action: { label: "View cart", onClick: () => window.dispatchEvent(new Event("amp-cart-open")) },
    });
    setJustAdded(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setJustAdded(false), 1400);
  }

  if (!inStock) {
    return (
      <Button size="lg" disabled className="w-full sm:w-auto">
        Out of stock
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="flex h-12 items-center rounded-sm border border-input">
        <button
          type="button"
          onClick={() => setQty((q) => Math.max(1, q - 1))}
          className="flex h-full w-11 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
          disabled={qty <= 1}
          aria-label="Decrease quantity"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="w-8 text-center font-mono text-sm tabular-nums" aria-live="polite">
          {qty}
        </span>
        <button
          type="button"
          onClick={() => setQty((q) => Math.min(max, q + 1))}
          className="flex h-full w-11 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
          disabled={qty >= max}
          aria-label="Increase quantity"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <Button
        size="lg"
        onClick={add}
        aria-live="polite"
        className="flex-1 sm:flex-none data-[added=true]:bg-emerald-600 data-[added=true]:hover:bg-emerald-600"
        data-added={justAdded}
      >
        {justAdded ? (
          <>
            <Check className="h-4 w-4" />
            Added
          </>
        ) : (
          <>
            <ShoppingCart className="h-4 w-4" />
            Add to cart
          </>
        )}
      </Button>

      <Button size="lg" variant="outline" asChild className="w-full sm:w-auto sm:flex-none">
        <Link href="/cart">View cart</Link>
      </Button>
    </div>
  );
}
