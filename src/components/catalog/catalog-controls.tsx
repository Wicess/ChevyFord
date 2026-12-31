"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal, Search, X, ArrowDownWideNarrow, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type Cat = { name: string; slug: string; count: number };
const CONDITIONS = [
  { value: "NEW", label: "New" },
  { value: "OEM", label: "OEM" },
  { value: "REMANUFACTURED", label: "Reman" },
  { value: "USED", label: "Used" },
];
const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "name", label: "Name A–Z" },
];

function useParamNav() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const setParams = React.useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(updates)) {
        if (v == null || v === "") next.delete(k);
        else next.set(k, v);
      }
      next.delete("page"); // any filter change resets paging
      const qs = next.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, sp],
  );
  return { sp, setParams };
}

/**
 * A single collapsible filter group used by the mobile Filters drawer — a native
 * `<details>/<summary>` (no shadcn Accordion) with a tidy header: label, an
 * optional torch-accent active-count pill, and a chevron that rotates when open.
 * Hairline separated from its neighbours; press feedback via `active:scale`.
 */
function FilterSection({
  title,
  activeCount,
  defaultOpen,
  children,
}: {
  title: string;
  activeCount?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details open={defaultOpen} className="group border-b border-border/60 last:border-b-0">
      <summary className="flex cursor-pointer list-none select-none items-center justify-between py-3.5 transition-transform active:scale-[0.98] [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2 font-display text-xs font-semibold uppercase tracking-[0.14em] text-foreground">
          {title}
          {activeCount ? (
            <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary/15 px-1.5 text-[10px] font-semibold tabular-nums text-primary ring-1 ring-inset ring-primary/25">
              {activeCount}
            </span>
          ) : null}
        </span>
        <ChevronDown
          className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="pb-4 pt-0.5">{children}</div>
    </details>
  );
}

function FilterPanel({
  categories,
  hideCategory,
  collapsible,
}: {
  categories: Cat[];
  hideCategory?: boolean;
  /** Mobile drawer variant: render groups as `<details>` accordions + a clear-all. */
  collapsible?: boolean;
}) {
  const { sp, setParams } = useParamNav();
  const activeConds = (sp.get("condition") ?? "").split(",").filter(Boolean);
  const [min, setMin] = React.useState(sp.get("min") ?? "");
  const [max, setMax] = React.useState(sp.get("max") ?? "");

  const activeCategory = sp.get("category");
  const appliedMin = sp.get("min");
  const appliedMax = sp.get("max");
  const showCategory = !hideCategory && categories.length > 0;
  const priceApplied = Boolean(appliedMin || appliedMax);
  const anyActive = Boolean(activeCategory || activeConds.length || priceApplied);

  function toggleCond(v: string) {
    const set = new Set(activeConds);
    if (set.has(v)) set.delete(v);
    else set.add(v);
    setParams({ condition: [...set].join(",") || null });
  }

  function clearAll() {
    setMin("");
    setMax("");
    const updates: Record<string, string | null> = { condition: null, min: null, max: null };
    if (!hideCategory) updates.category = null;
    setParams(updates);
  }

  // ── Group bodies (identical controls in both variants) ──────────────────────
  const categoryBody = (
    <ul className={cn("space-y-0.5", collapsible && "max-h-72 overflow-y-auto [scrollbar-width:thin]")}>
      {categories.map((c) => {
        const active = activeCategory === c.slug;
        return (
          <li key={c.slug}>
            <button
              type="button"
              onClick={() => setParams({ category: active ? null : c.slug })}
              aria-pressed={active}
              className={cn(
                "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors active:scale-[0.98] hover:bg-accent",
                active && "bg-accent font-medium text-primary",
              )}
            >
              <span className="truncate pr-2 text-left">{c.name}</span>
              <span
                className={cn(
                  "shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground",
                  active && "text-primary",
                )}
              >
                {c.count}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  const conditionBody = (
    <div className="flex flex-wrap gap-2">
      {CONDITIONS.map((c) => {
        const active = activeConds.includes(c.value);
        return (
          <button
            key={c.value}
            type="button"
            onClick={() => toggleCond(c.value)}
            aria-pressed={active}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors active:scale-[0.98]",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:bg-accent",
            )}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );

  const priceBody = (
    <>
      <div className="flex items-center gap-2">
        <Input
          type="number"
          inputMode="numeric"
          placeholder="Min"
          value={min}
          onChange={(e) => setMin(e.target.value)}
          className="h-9"
          aria-label="Minimum price"
        />
        <span className="text-muted-foreground">–</span>
        <Input
          type="number"
          inputMode="numeric"
          placeholder="Max"
          value={max}
          onChange={(e) => setMax(e.target.value)}
          className="h-9"
          aria-label="Maximum price"
        />
      </div>
      <Button
        variant="secondary"
        size="sm"
        className="mt-2 w-full active:scale-[0.98]"
        onClick={() => setParams({ min: min || null, max: max || null })}
      >
        Apply price
      </Button>
    </>
  );

  // ── Mobile drawer: collapsible `<details>` accordion ────────────────────────
  if (collapsible) {
    return (
      <div className="-mt-1">
        {showCategory && (
          <FilterSection title="Category" defaultOpen activeCount={activeCategory ? 1 : 0}>
            {categoryBody}
          </FilterSection>
        )}
        <FilterSection title="Condition" defaultOpen={activeConds.length > 0} activeCount={activeConds.length}>
          {conditionBody}
        </FilterSection>
        <FilterSection title="Price (USD)" defaultOpen={priceApplied} activeCount={priceApplied ? 1 : 0}>
          {priceBody}
        </FilterSection>

        {anyActive && (
          <button
            type="button"
            onClick={clearAll}
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-md border border-border py-2 text-xs font-medium text-muted-foreground transition-colors active:scale-[0.98] hover:bg-accent hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
            Clear all filters
          </button>
        )}
      </div>
    );
  }

  // ── Desktop sidebar: flat layout (unchanged) ────────────────────────────────
  return (
    <div className="space-y-6">
      {showCategory && (
        <div>
          <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Category
          </h3>
          {categoryBody}
        </div>
      )}

      <div>
        <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Condition
        </h3>
        {conditionBody}
      </div>

      <div>
        <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Price (USD)
        </h3>
        {priceBody}
      </div>
    </div>
  );
}

/**
 * Horizontally-scrollable category chips — the app-style rail shown under the
 * toolbar on mobile (desktop uses the sidebar). Tapping toggles the category.
 */
export function CategoryChips({ categories }: { categories: Cat[] }) {
  const { sp, setParams } = useParamNav();
  if (categories.length === 0) return null;
  const active = sp.get("category");

  return (
    // Mobile entrance, staggered just after the toolbar. `md:!animate-none`
    // keeps larger screens static (this rail only shows below lg anyway).
    <Reveal
      delay={90}
      className="mb-5 -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:!animate-none"
    >
      <button
        type="button"
        onClick={() => setParams({ category: null })}
        className={cn(
          "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
          !active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
        )}
      >
        All
      </button>
      {categories.map((c) => {
        const on = active === c.slug;
        return (
          <button
            key={c.slug}
            type="button"
            onClick={() => setParams({ category: on ? null : c.slug })}
            className={cn(
              "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
              on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-accent",
            )}
          >
            {c.name}
            <span className="ml-1.5 text-xs opacity-60">{c.count}</span>
          </button>
        );
      })}
    </Reveal>
  );
}

export function CatalogSidebar({ categories, hideCategory }: { categories: Cat[]; hideCategory?: boolean }) {
  return (
    <aside className="hidden w-56 shrink-0 lg:block">
      <div className="sticky top-24">
        <FilterPanel categories={categories} hideCategory={hideCategory} />
      </div>
    </aside>
  );
}

/**
 * Mobile-only sort — a slim icon trigger (ArrowDownWideNarrow) that opens a
 * compact popover of the sort options, replacing the space-hungry "Newest ▾"
 * dropdown on small screens. Reuses the same state/handler/options as the
 * desktop <Select>, so behaviour is identical; it's purely a tighter, more
 * deliberate surface. Keyboard: Escape closes + restores focus to the trigger;
 * options are native buttons (role=menuitemradio) so they're tab/enter usable.
 */
function MobileSort() {
  const { sp, setParams } = useParamNav();
  const current = sp.get("sort") ?? "newest";
  const [open, setOpen] = React.useState(false);
  const [coords, setCoords] = React.useState<{ top: number; right: number } | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const activeLabel = SORTS.find((s) => s.value === current)?.label ?? "Newest";

  // Anchor the menu to the trigger. It renders in a portal on <body> (below) so
  // it escapes the toolbar's reveal stacking/filter context — otherwise its
  // z-index is trapped and the chips/grid paint over it.
  const place = React.useCallback(() => {
    const r = triggerRef.current?.getBoundingClientRect();
    if (r) setCoords({ top: r.bottom + 8, right: Math.max(8, window.innerWidth - r.right) });
  }, []);

  React.useEffect(() => {
    if (!open) return;
    place();
    function onPointer(e: MouseEvent | TouchEvent) {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    // A scroll or resize moves the trigger — simplest correct behaviour is to close.
    function onReflow() {
      setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onReflow, true);
    window.addEventListener("resize", onReflow);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onReflow, true);
      window.removeEventListener("resize", onReflow);
    };
  }, [open, place]);

  return (
    <div className="md:hidden">
      <Button
        ref={triggerRef}
        type="button"
        variant="outline"
        size="icon"
        className="h-10 w-10"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Sort — currently ${activeLabel}`}
        onClick={() => setOpen((o) => !o)}
      >
        <ArrowDownWideNarrow className={cn("h-4 w-4 transition-colors", open && "text-primary")} />
      </Button>
      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="Sort parts by"
            style={{ position: "fixed", top: coords.top, right: coords.right }}
            className="z-[60] w-52 origin-top-right animate-fade-in rounded-xl border border-border bg-card p-1.5 shadow-xl shadow-black/25"
          >
            <p className="px-2.5 pb-1 pt-1.5 font-display text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Sort by
            </p>
            {SORTS.map((s) => {
              const active = s.value === current;
              return (
                <button
                  key={s.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    setParams({ sort: s.value });
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors active:scale-[0.98]",
                    active ? "bg-accent font-medium text-primary" : "hover:bg-accent",
                  )}
                >
                  {s.label}
                  {active && <Check className="h-4 w-4 shrink-0" aria-hidden />}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}

export function CatalogToolbar({
  total,
  categories,
  hideCategory,
  hideSearch,
}: {
  total: number;
  categories: Cat[];
  hideCategory?: boolean;
  hideSearch?: boolean;
}) {
  const { sp, setParams } = useParamNav();
  const [q, setQ] = React.useState(sp.get("q") ?? "");

  React.useEffect(() => {
    setQ(sp.get("q") ?? "");
  }, [sp]);

  return (
    // Mobile: subtle entrance for the whole toolbar. `md:!animate-none` keeps
    // desktop exactly as before (no reveal animation there).
    <Reveal delay={40} className="mb-5 flex flex-wrap items-center gap-3 md:!animate-none">
      {hideSearch ? (
        <span className="flex-1" />
      ) : (
        <form
          className="relative flex-1 min-w-[12rem]"
          onSubmit={(e) => {
            e.preventDefault();
            setParams({ q: q || null });
          }}
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search parts, OEM #…"
            className="h-10 pl-9"
            aria-label="Search parts"
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                setParams({ q: null });
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </form>
      )}

      <span className="hidden text-sm text-muted-foreground sm:inline">
        {total} {total === 1 ? "part" : "parts"}
      </span>

      {/* Desktop sort — unchanged; hidden on mobile in favour of MobileSort. */}
      <Select value={sp.get("sort") ?? "newest"} onValueChange={(v) => setParams({ sort: v })}>
        <SelectTrigger className="h-10 w-[11rem] max-md:hidden" aria-label="Sort">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SORTS.map((s) => (
            <SelectItem key={s.value} value={s.value}>
              {s.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Mobile sort — compact icon-triggered popover */}
      <MobileSort />

      {/* Mobile filter sheet */}
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline" size="icon" className="h-10 w-10 lg:hidden" aria-label="Filters">
            <SlidersHorizontal className="h-4 w-4" />
          </Button>
        </SheetTrigger>
        <SheetContent side="right" className="w-[85%] max-w-sm overflow-y-auto">
          <SheetHeader className="px-0">
            <SheetTitle className="font-display uppercase tracking-[0.1em]">Filters</SheetTitle>
          </SheetHeader>
          <FilterPanel categories={categories} hideCategory={hideCategory} collapsible />
        </SheetContent>
      </Sheet>
    </Reveal>
  );
}
