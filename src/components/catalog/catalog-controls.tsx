"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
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

function FilterPanel({ categories, hideCategory }: { categories: Cat[]; hideCategory?: boolean }) {
  const { sp, setParams } = useParamNav();
  const activeConds = (sp.get("condition") ?? "").split(",").filter(Boolean);
  const [min, setMin] = React.useState(sp.get("min") ?? "");
  const [max, setMax] = React.useState(sp.get("max") ?? "");

  function toggleCond(v: string) {
    const set = new Set(activeConds);
    if (set.has(v)) set.delete(v);
    else set.add(v);
    setParams({ condition: [...set].join(",") || null });
  }

  return (
    <div className="space-y-6">
      {!hideCategory && categories.length > 0 && (
        <div>
          <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Category
          </h3>
          <ul className="space-y-0.5">
            {categories.map((c) => {
              const active = sp.get("category") === c.slug;
              return (
                <li key={c.slug}>
                  <button
                    type="button"
                    onClick={() => setParams({ category: active ? null : c.slug })}
                    className={cn(
                      "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent",
                      active && "bg-accent font-medium text-primary",
                    )}
                  >
                    <span>{c.name}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">{c.count}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div>
        <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Condition
        </h3>
        <div className="flex flex-wrap gap-2">
          {CONDITIONS.map((c) => {
            const active = activeConds.includes(c.value);
            return (
              <button
                key={c.value}
                type="button"
                onClick={() => toggleCond(c.value)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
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
      </div>

      <div>
        <h3 className="mb-2 font-display text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Price (USD)
        </h3>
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
          className="mt-2 w-full"
          onClick={() => setParams({ min: min || null, max: max || null })}
        >
          Apply price
        </Button>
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
    <div className="mb-5 -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
    </div>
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
    <div className="mb-5 flex flex-wrap items-center gap-3">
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

      <Select value={sp.get("sort") ?? "newest"} onValueChange={(v) => setParams({ sort: v })}>
        <SelectTrigger className="h-10 w-[11rem]" aria-label="Sort">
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

      {/* Mobile filter sheet */}
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline" size="icon" className="h-10 w-10 lg:hidden" aria-label="Filters">
            <SlidersHorizontal className="h-4 w-4" />
          </Button>
        </SheetTrigger>
        <SheetContent side="right" className="w-[85%] max-w-sm overflow-y-auto">
          <SheetHeader className="px-0">
            <SheetTitle>Filters</SheetTitle>
          </SheetHeader>
          <FilterPanel categories={categories} hideCategory={hideCategory} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
