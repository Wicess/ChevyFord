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
      /* Glass chrome that mirrors the header: backdrop-blur-xl, a hairline top
         border, and a soft upward elevation so the bar reads as part of the
         site's bottom chrome rather than a flat slab. Theme-aware via tokens
         (light + dark) — the supports-[backdrop-filter] fallback deepens the
         tint where blur is unavailable. */
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-background/80 shadow-[0_-10px_34px_-24px_rgba(0,0,0,0.55)] backdrop-blur-xl supports-[backdrop-filter]:bg-background/70 pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {/* Chrome hairline: a whisper-thin highlight along the very top edge, the
          way brushed metal catches light. Purely decorative. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-foreground/10 to-transparent"
      />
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
                  "group relative flex h-14 flex-col items-center justify-center gap-1 text-[10px] font-medium tracking-wide transition-colors duration-300 ease-smooth active:scale-[0.95]",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {/* Active indicator: a short torch-red bar tucked against the top
                    border — scales in from the center so it feels deliberate. */}
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-0 h-[2px] w-9 rounded-full bg-primary shadow-[0_0_10px_hsl(var(--primary)/0.6)] transition-all duration-300 ease-smooth",
                    active ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
                  )}
                />
                {/* Icon sits inside a soft glow pill. On the active tab the pill
                    lights with a restrained torch tint + glow; on tap it presses. */}
                <span
                  className={cn(
                    "relative flex h-8 w-12 items-center justify-center rounded-full transition-all duration-300 ease-smooth",
                    active
                      ? "bg-primary/10 shadow-[inset_0_0_0_1px_hsl(var(--primary)/0.18)]"
                      : "bg-transparent group-hover:bg-foreground/[0.06]",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-[22px] w-[22px] transition-transform duration-300 ease-smooth group-active:scale-90",
                      active && "scale-110",
                    )}
                  />
                  {isCart && count > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold leading-none text-primary-foreground shadow-[0_0_0_2px_hsl(var(--background))]">
                      {count > 99 ? "99+" : count}
                    </span>
                  )}
                </span>
                <span className={cn("transition-opacity duration-300 ease-smooth", active ? "opacity-100" : "opacity-80")}>
                  {tab.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
