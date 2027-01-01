"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/**
 * Mobile-only top bar for the admin chrome. Hamburger opens a slide-in drawer
 * containing the same nav as the desktop sidebar (passed in as children).
 */
export function AdminMobileTopbar({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the drawer whenever the route changes (so tapping a link dismisses it).
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    // Fixed (not sticky) so it stays anchored even when the parent uses
    // `overflow-hidden` — sticky positioning silently fails inside a clipped
    // ancestor. lg:hidden hides it on desktop where the fixed sidebar takes over.
    <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-3 border-b border-white/5 bg-brand-carbon px-4 text-white shadow-sm lg:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <button
            type="button"
            aria-label="Open menu"
            className="-ml-2 grid size-9 place-items-center rounded-lg text-zinc-200 transition-colors hover:bg-white/10"
          >
            <Menu className="size-5" />
          </button>
        </SheetTrigger>
        <SheetContent side="left" className="w-72 border-0 bg-brand-carbon p-0 text-zinc-200">
          <SheetTitle className="sr-only">Admin navigation</SheetTitle>
          {children}
        </SheetContent>
      </Sheet>
      <p className="text-sm font-bold uppercase tracking-[0.25em]">
        AMP <span className="text-brand-torch-bright">HQ</span>
      </p>
    </header>
  );
}
