"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, Search, User, ChevronDown, Car } from "lucide-react";
import { cn } from "@/lib/utils";
import { type NavItem } from "@/lib/nav";
import { ThemeToggle } from "./theme-toggle";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { PwaInstallButton } from "@/components/pwa/pwa-install-button";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";

const ICON_BTN =
  "text-neutral-700 hover:bg-black/5 hover:text-neutral-900 dark:text-white dark:hover:bg-white/10 dark:hover:text-white";

export function Header({ items }: { items: NavItem[] }) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  // Close the mobile sheet on navigation.
  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-black/10 bg-white/85 text-neutral-900 shadow-[0_10px_34px_-24px_rgba(0,0,0,0.25)] backdrop-blur-xl supports-[backdrop-filter]:bg-white/70 dark:border-white/10 dark:bg-[#0a0b0d]/90 dark:text-white dark:shadow-[0_10px_34px_-24px_rgba(0,0,0,0.9)] dark:supports-[backdrop-filter]:bg-[#0a0b0d]/75">
      <div className="container flex h-[4.25rem] items-center gap-3 lg:h-[4.75rem] lg:gap-3 min-[1400px]:gap-5">
        {/* Mobile menu trigger */}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className={cn(ICON_BTN, "lg:hidden")} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="w-[88%] max-w-sm overflow-y-auto scrollbar-none border-black/10 bg-white p-0 text-neutral-900 dark:border-white/10 dark:bg-[#0a0b0d] dark:text-white"
          >
            <SheetHeader className="border-b border-black/10 dark:border-white/10">
              <SheetTitle asChild>
                {/* Logo sits on a dark plate so the chrome lockup reads in light mode too */}
                <Link
                  href="/"
                  aria-label="American Muscle Parts Direct — home"
                  className="inline-block w-fit rounded-xl bg-[#0a0b0d] px-3 py-2 leading-[0] dark:bg-transparent dark:px-0 dark:py-0"
                >
                  <Image
                    src="/brand/amp-lockup.webp"
                    alt="American Muscle Parts Direct"
                    width={97}
                    height={32}
                    className="block h-8 w-[97px] max-w-none select-none"
                  />
                </Link>
              </SheetTitle>
            </SheetHeader>
            <MobileNav items={items} />
          </SheetContent>
        </Sheet>

        {/* Logo — chrome lockup sits on a subtle dark plate in light mode so it stays legible.
            Direct Image with explicit display-size props so it can't collapse inside the plate. */}
        <Link
          href="/"
          aria-label="American Muscle Parts Direct — home"
          className="inline-block rounded-xl bg-[#0a0b0d] px-3 py-2 leading-[0] dark:bg-transparent dark:px-0 dark:py-0"
        >
          <Image
            src="/brand/amp-lockup.webp"
            alt="American Muscle Parts Direct"
            width={110}
            height={36}
            priority
            className="block h-9 w-[110px] max-w-none select-none"
          />
        </Link>

        {/* Desktop nav */}
        <nav className="ml-3 hidden items-center gap-0.5 lg:flex" aria-label="Primary">
          {items.map((item) => (
            <DesktopNavItem key={item.label} item={item} active={isActive(pathname, item.href)} />
          ))}
        </nav>

        {/* Utility actions */}
        <div className="ml-auto flex items-center gap-1">
          <Link
            href="/#find"
            className="group mr-1 hidden items-center gap-2 rounded-full bg-primary py-2 pl-4 pr-2 text-sm font-semibold text-primary-foreground shadow-[0_12px_30px_-14px_hsl(var(--primary)/0.9)] transition-transform duration-300 ease-smooth hover:-translate-y-px active:scale-[0.98] min-[1400px]:inline-flex"
          >
            Find my vehicle
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-foreground/15 transition-transform duration-300 ease-smooth group-hover:translate-x-0.5">
              <Car className="h-4 w-4" />
            </span>
          </Link>
          <PwaInstallButton />
          <Button variant="ghost" size="icon" asChild aria-label="Search parts" className={ICON_BTN}>
            <Link href="/search">
              <Search className="h-5 w-5" />
            </Link>
          </Button>
          <ThemeToggle className={ICON_BTN} />
          <Button variant="ghost" size="icon" asChild aria-label="Account" className={cn(ICON_BTN, "hidden sm:inline-flex")}>
            <Link href="/account">
              <User className="h-5 w-5" />
            </Link>
          </Button>
          <CartDrawer />
        </div>
      </div>
    </header>
  );
}

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

function DesktopNavItem({ item, active }: { item: NavItem; active: boolean }) {
  const linkCls = cn(
    "inline-flex items-center gap-1 rounded-full px-2.5 py-2 text-sm font-medium transition-colors duration-200 min-[1400px]:px-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    "text-neutral-600 hover:bg-black/5 hover:text-neutral-900 dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white",
    active && "bg-black/5 text-neutral-900 dark:bg-white/10 dark:text-white",
  );

  if (!item.groups) {
    return (
      <Link href={item.href} className={linkCls}>
        {item.label}
      </Link>
    );
  }

  // Hover/focus mega-menu (group-based). Keyboard reachable via focus-within.
  return (
    <div className="group relative">
      <Link href={item.href} className={linkCls} aria-haspopup="true">
        {item.label}
        <ChevronDown className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:rotate-180" />
      </Link>
      <div className="invisible absolute left-0 top-full z-50 min-w-[16rem] translate-y-2 rounded-2xl border border-black/10 bg-white p-4 text-neutral-900 opacity-0 shadow-soft-lg transition-all duration-200 ease-smooth group-hover:visible group-hover:translate-y-1 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-1 group-focus-within:opacity-100 dark:border-white/10 dark:bg-[#0e1116] dark:text-white">
        <div className="flex gap-6">
          {item.groups.map((grp) => (
            <div key={grp.heading} className="min-w-[13rem]">
              <p className="mb-2 font-display text-xs font-semibold uppercase tracking-[0.12em] text-neutral-400 dark:text-white/50">
                {grp.heading}
              </p>
              <ul className="space-y-0.5">
                {grp.links.map((lnk) => (
                  <li key={lnk.href}>
                    <Link
                      href={lnk.href}
                      className="flex items-baseline justify-between gap-3 rounded-md px-2 py-1.5 text-sm text-neutral-600 transition-colors hover:bg-black/5 hover:text-neutral-900 dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      <span>{lnk.label}</span>
                      {lnk.note && (
                        <span className="font-mono text-[11px] text-neutral-400 dark:text-white/40">
                          {lnk.note}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Shared row styling for the mobile drawer. A top-level row reads as a premium,
// tactile target: torch-red left indicator + tint when active, soft wash on
// hover, and a gentle press (active:scale) — all theme-aware, motion-safe.
const MOBILE_ROW =
  "relative flex items-center justify-between rounded-lg px-3 py-2.5 text-base font-medium transition-[background-color,color,transform] duration-200 ease-smooth active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0";
const MOBILE_ROW_INACTIVE =
  "text-neutral-900 hover:bg-black/5 dark:text-white dark:hover:bg-white/10";
const MOBILE_ROW_ACTIVE =
  "bg-primary/10 text-primary before:absolute before:left-0 before:top-1/2 before:h-5 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-primary";

function MobileNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="px-2 py-2.5" aria-label="Mobile">
      <ul>
        {items.map((item, i) => {
          const active = isActive(pathname, item.href);
          // Quick staggered entrance — re-fires each time the drawer mounts.
          // Under reduced-motion the global rule collapses duration to ~0.
          const stagger = { animationDelay: `${i * 45}ms` } as React.CSSProperties;

          return (
            <li key={item.label} className="rise" style={stagger}>
              {item.groups ? (
                <details className="group">
                  <summary
                    className={cn(
                      MOBILE_ROW,
                      active ? MOBILE_ROW_ACTIVE : MOBILE_ROW_INACTIVE,
                      "cursor-pointer list-none [&::-webkit-details-marker]:hidden",
                    )}
                  >
                    {item.label}
                    <ChevronDown className="h-4 w-4 opacity-60 transition-transform duration-300 ease-smooth group-open:rotate-180" />
                  </summary>
                  <div className="space-y-2.5 pb-1.5 pl-3">
                    {item.groups.map((grp) => (
                      <div key={grp.heading}>
                        <p className="px-2 pt-2 font-display text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-400 dark:text-white/50">
                          {grp.heading}
                        </p>
                        <ul>
                          {grp.links.map((lnk) => {
                            const subActive = isActive(pathname, lnk.href);
                            return (
                              <li key={lnk.href}>
                                <SheetClose asChild>
                                  <Link
                                    href={lnk.href}
                                    aria-current={subActive ? "page" : undefined}
                                    className={cn(
                                      "flex items-baseline justify-between gap-3 rounded-md px-2 py-1.5 text-sm transition-[background-color,color,transform] duration-200 ease-smooth active:scale-[0.98]",
                                      subActive
                                        ? "text-primary"
                                        : "text-neutral-700 hover:bg-black/5 dark:text-white dark:hover:bg-white/10",
                                    )}
                                  >
                                    <span>{lnk.label}</span>
                                    {lnk.note && (
                                      <span className="font-mono text-[11px] text-neutral-400 dark:text-white/50">
                                        {lnk.note}
                                      </span>
                                    )}
                                  </Link>
                                </SheetClose>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                </details>
              ) : (
                <SheetClose asChild>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(MOBILE_ROW, active ? MOBILE_ROW_ACTIVE : MOBILE_ROW_INACTIVE)}
                  >
                    {item.label}
                  </Link>
                </SheetClose>
              )}
            </li>
          );
        })}
      </ul>
      <div
        className="rise mt-2.5 flex items-center justify-between border-t border-black/10 px-3 pt-3.5 dark:border-white/10"
        style={{ animationDelay: `${items.length * 45}ms` } as React.CSSProperties}
      >
        <span className="text-sm font-medium text-neutral-600 dark:text-white/70">Appearance</span>
        <ThemeToggle className="border border-black/10 bg-black/[0.03] text-neutral-700 hover:bg-black/[0.06] dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10" />
      </div>
    </nav>
  );
}
