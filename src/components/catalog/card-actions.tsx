"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, ShoppingCart, Zap } from "lucide-react";
import { addToCart } from "@/lib/cart-store";
import { cn } from "@/lib/utils";

/**
 * The in-card commerce controls: "Add to Cart" (stays on the grid, confirms in
 * place) and "Buy Now" (adds, then jumps straight to checkout). Server re-prices
 * from the DB at checkout — the cart snapshot here is display-only. No-ops when
 * the part is out of stock.
 */
export function CardActions({
  slug,
  name,
  priceCents,
  image,
  stock,
}: {
  slug: string;
  name: string;
  priceCents: number;
  image: string | null;
  stock: number;
}) {
  const router = useRouter();
  const [added, setAdded] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const soldOut = stock <= 0;

  function add() {
    addToCart({ slug, name, priceCents, image, maxStock: stock }, 1);
    window.dispatchEvent(new CustomEvent("amp-cart-open"));
  }

  function onAdd() {
    if (soldOut) return;
    add();
    toast.success("Added to cart", { description: name });
    setAdded(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1400);
  }

  function onBuy() {
    if (soldOut) return;
    addToCart({ slug, name, priceCents, image, maxStock: stock }, 1);
    router.push("/checkout");
  }

  if (soldOut) {
    return (
      <div className="mt-3 rounded-xl bg-secondary py-2.5 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Sold out
      </div>
    );
  }

  return (
    <div className="mt-3 grid grid-cols-2 gap-1.5">
      <button
        type="button"
        onClick={onAdd}
        aria-label={`Add ${name} to cart`}
        className={cn(
          "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-[11px] font-semibold uppercase tracking-wide",
          "ring-1 ring-inset transition-[transform,background-color,color] duration-200 ease-smooth active:scale-[0.97]",
          added
            ? "bg-emerald-600 text-white ring-emerald-600"
            : "bg-secondary text-foreground ring-border hover:bg-accent",
        )}
      >
        {added ? <Check className="h-3.5 w-3.5" /> : <ShoppingCart className="h-3.5 w-3.5" />}
        <span>{added ? "Added" : "Add"}</span>
      </button>
      <button
        type="button"
        onClick={onBuy}
        aria-label={`Buy ${name} now`}
        className={cn(
          "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-primary text-[11px] font-semibold uppercase tracking-wide text-primary-foreground",
          "shadow-[0_10px_24px_-14px_hsl(var(--primary)/0.9)] transition-transform duration-200 ease-smooth hover:-translate-y-px active:scale-[0.97]",
        )}
      >
        <Zap className="h-3.5 w-3.5" />
        <span>Buy now</span>
      </button>
    </div>
  );
}
