"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, Search, User, ShoppingCart, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { readCart, cartCount, subscribeCart } from "@/lib/cart-store";

/**
 * App-like bottom tab bar (mobile/tablet only). Five top-level destinations,
 * safe-area aware, with an animated active indicator and a live cart badge.
 * Hidden on lg+ where the header nav takes over. The matching bottom padding on
 * <main> (layout.tsx) keeps content clear of the bar.
 */
type Tab = { href: string; label: string; icon: LucideIcon; match: (p: string) => boolean };

const TABS: Tab[] = [
  { href: "/", label: "Home", icon: Home, match: (p) => p === "/" },
  { href: "/parts", label: "Shop", icon: LayoutGrid, match: (p) => p.startsWith("/parts") || p.startsWith("/corvette") || p.startsWith("/mustang") },
  { href: "/search", label: "Search", icon: Search, match: (p) => p.startsWith("/search") },
  { href: "/account", label: "Account", icon: User, match: (p) => p.startsWith("/account") },
  { href: "/cart", label: "Cart", icon: ShoppingCart, match: (p) => p.startsWith("/cart") },
];

export function BottomNav() {
  const pathname = usePathname();
  const [count, setCount] = React.useState(0);

  React.useEffect(() => {
    setCount(cartCount(readCart()));
    return subscribeCart(() => setCount(cartCount(readCart())));
  }, []);

  // Hide inside the admin area — it has its own chrome.
  if (pathname.startsWith("/admin")) return null;

  return (
    <nav
      aria-label="Primary mobile"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/90 backdrop-blur-lg pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-around">
        {TABS.map((tab) => {
          const active = tab.match(pathname);
          const Icon = tab.icon;
          const isCart = tab.href === "/cart";
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                {/* active indicator */}
                <span
                  className={cn(
                    "absolute top-0 h-0.5 w-8 rounded-full bg-primary transition-all duration-300 ease-smooth",
                    active ? "opacity-100 scale-x-100" : "opacity-0 scale-x-0",
                  )}
                />
                <span className="relative">
                  <Icon
                    className={cn(
                      "h-[22px] w-[22px] transition-transform duration-200 ease-smooth group-active:scale-90",
                      active && "scale-105",
                    )}
                  />
                  {isCart && count > 0 && (
                    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold leading-none text-primary-foreground">
                      {count > 99 ? "99+" : count}
                    </span>
                  )}
                </span>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
