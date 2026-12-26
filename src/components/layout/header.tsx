"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, ShoppingCart, User, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { PRIMARY_NAV, type NavItem } from "@/lib/nav";
import { Wordmark } from "./wordmark";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";

export function Header() {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  // Close the mobile sheet on navigation.
  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="container flex h-16 items-center gap-4">
        {/* Mobile menu trigger */}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[88%] max-w-sm overflow-y-auto p-0">
            <SheetHeader className="border-b">
              <SheetTitle asChild>
                <Wordmark className="text-xl" animated={false} />
              </SheetTitle>
            </SheetHeader>
            <MobileNav items={PRIMARY_NAV} />
          </SheetContent>
        </Sheet>

        <Wordmark className="text-xl md:text-2xl" />

        {/* Desktop nav */}
        <nav className="ml-4 hidden items-center lg:flex" aria-label="Primary">
          {PRIMARY_NAV.map((item) => (
            <DesktopNavItem key={item.label} item={item} active={isActive(pathname, item.href)} />
          ))}
        </nav>

        {/* Utility actions */}
        <div className="ml-auto flex items-center gap-0.5">
          <Button variant="ghost" size="icon" asChild aria-label="Search parts">
            <Link href="/search">
              <Search className="h-5 w-5" />
            </Link>
          </Button>
          <Button variant="ghost" size="icon" asChild aria-label="Account" className="hidden sm:inline-flex">
            <Link href="/account">
              <User className="h-5 w-5" />
            </Link>
          </Button>
          <Button variant="ghost" size="icon" asChild aria-label="Cart">
            <Link href="/cart">
              <ShoppingCart className="h-5 w-5" />
            </Link>
          </Button>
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
    "inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    active && "text-foreground",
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
      <div className="invisible absolute left-0 top-full z-50 min-w-[16rem] translate-y-1 rounded-lg border border-border bg-popover p-4 opacity-0 shadow-lg transition-all duration-150 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
        <div className="flex gap-6">
          {item.groups.map((grp) => (
            <div key={grp.heading} className="min-w-[13rem]">
              <p className="mb-2 font-display text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                {grp.heading}
              </p>
              <ul className="space-y-0.5">
                {grp.links.map((lnk) => (
                  <li key={lnk.href}>
                    <Link
                      href={lnk.href}
                      className="flex items-baseline justify-between gap-3 rounded-md px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-accent"
                    >
                      <span>{lnk.label}</span>
                      {lnk.note && (
                        <span className="font-mono text-[11px] text-muted-foreground">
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

function MobileNav({ items }: { items: NavItem[] }) {
  return (
    <nav className="px-2 py-3" aria-label="Mobile">
      <ul className="space-y-0.5">
        {items.map((item) => (
          <li key={item.label}>
            {item.groups ? (
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between rounded-md px-3 py-3 text-base font-medium text-foreground hover:bg-accent [&::-webkit-details-marker]:hidden">
                  {item.label}
                  <ChevronDown className="h-4 w-4 opacity-60 transition-transform group-open:rotate-180" />
                </summary>
                <div className="space-y-3 pb-2 pl-3">
                  {item.groups.map((grp) => (
                    <div key={grp.heading}>
                      <p className="px-2 pt-2 font-display text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                        {grp.heading}
                      </p>
                      <ul>
                        {grp.links.map((lnk) => (
                          <li key={lnk.href}>
                            <SheetClose asChild>
                              <Link
                                href={lnk.href}
                                className="flex items-baseline justify-between gap-3 rounded-md px-2 py-2 text-sm text-foreground hover:bg-accent"
                              >
                                <span>{lnk.label}</span>
                                {lnk.note && (
                                  <span className="font-mono text-[11px] text-muted-foreground">
                                    {lnk.note}
                                  </span>
                                )}
                              </Link>
                            </SheetClose>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </details>
            ) : (
              <SheetClose asChild>
                <Link
                  href={item.href}
                  className="block rounded-md px-3 py-3 text-base font-medium text-foreground hover:bg-accent"
                >
                  {item.label}
                </Link>
              </SheetClose>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
