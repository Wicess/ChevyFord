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
      <div className="rounded-xl bg-black/[0.04] py-2.5 text-center text-[11px] font-semibold uppercase tracking-[0.12em] text-black/40 ring-1 ring-inset ring-black/10 dark:bg-white/5 dark:text-white/45 dark:ring-white/10">
        Sold out
      </div>
    );
  }

  return (
    <div className="flex items-stretch gap-1.5">
      {/* Primary — Buy now (torch, app-like) */}
      <button
        type="button"
        onClick={onBuy}
        aria-label={`Buy ${name} now`}
        className={cn(
          "inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl text-[11px] font-bold uppercase tracking-[0.1em] text-primary-foreground sm:h-10",
          "bg-[linear-gradient(180deg,hsl(var(--primary))_0%,hsl(350_84%_42%)_100%)]",
          "shadow-[0_12px_26px_-14px_hsl(var(--primary)),inset_0_1px_0_0_hsl(0_0%_100%/0.22)]",
          "transition-transform duration-200 ease-smooth hover:-translate-y-px active:scale-[0.97]",
        )}
      >
        <Zap className="h-3.5 w-3.5" strokeWidth={2.4} />
        <span>Buy now</span>
      </button>
      {/* Secondary — Add to cart (compact chrome icon) */}
      <button
        type="button"
        onClick={onAdd}
        aria-label={`Add ${name} to cart`}
        title="Add to cart"
        className={cn(
          "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset transition-[transform,background-color,color] duration-200 ease-smooth active:scale-[0.94] sm:h-10 sm:w-10",
          added
            ? "bg-emerald-600 text-white ring-emerald-500"
            : "bg-black/[0.04] text-neutral-900 ring-black/10 hover:bg-black/[0.07] hover:ring-black/20 dark:bg-white/[0.06] dark:text-white dark:ring-white/15 dark:hover:bg-white/[0.12] dark:hover:ring-white/25",
        )}
      >
        {added ? <Check className="h-4 w-4" /> : <ShoppingCart className="h-4 w-4" />}
      </button>
    </div>
  );
}
