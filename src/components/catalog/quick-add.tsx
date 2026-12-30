"use client";

import * as React from "react";
import { toast } from "sonner";
import { Check, Plus, ShoppingCart } from "lucide-react";
import { addToCart } from "@/lib/cart-store";
import { cn } from "@/lib/utils";

/**
 * QuickAdd — the app-style circular "+ cart" button that sits in a product
 * card's image corner (see mobile commerce refs). Adds one unit without leaving
 * the grid; momentary check-state confirmation; no-ops when out of stock.
 */
export function QuickAdd({
  slug,
  name,
  priceCents,
  image,
  stock,
  className,
}: {
  slug: string;
  name: string;
  priceCents: number;
  image: string | null;
  stock: number;
  className?: string;
}) {
  const [added, setAdded] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const soldOut = stock <= 0;

  function onClick(e: React.MouseEvent) {
    // The card is a <Link>; don't navigate when the user taps quick-add.
    e.preventDefault();
    e.stopPropagation();
    if (soldOut) return;
    addToCart({ slug, name, priceCents, image, maxStock: stock }, 1);
    window.dispatchEvent(new Event("amp-cart-open"));
    toast.success("Added to cart", {
      description: name,
      action: { label: "View cart", onClick: () => window.dispatchEvent(new Event("amp-cart-open")) },
    });
    setAdded(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1400);
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={soldOut}
      aria-label={soldOut ? "Out of stock" : `Add ${name} to cart`}
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-full shadow-soft ring-1 ring-black/5 transition-transform duration-200 ease-smooth",
        "active:scale-90",
        soldOut
          ? "cursor-not-allowed bg-muted text-muted-foreground"
          : added
            ? "bg-emerald-600 text-white"
            : "bg-primary text-primary-foreground hover:scale-105",
        className,
      )}
    >
      {soldOut ? (
        <ShoppingCart className="h-4 w-4 opacity-60" />
      ) : added ? (
        <Check className="h-4 w-4" />
      ) : (
        <Plus className="h-4 w-4" strokeWidth={2.5} />
      )}
    </button>
  );
}
