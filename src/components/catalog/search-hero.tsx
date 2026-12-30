"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, ArrowRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

const SUGGESTIONS = ["Brakes", "Suspension", "Corvette", "Mustang", "OEM #"] as const;

/**
 * The search page's hero input — a large, focus-ring search field that fills the
 * header's right column and makes search the page's headline action. Replaces
 * the small toolbar search on /search (passed `hideSearch` there). Chrome-palette
 * + torch accent, theme-aware in both dark and light.
 */
export function SearchHero() {
  const router = useRouter();
  const sp = useSearchParams();
  const [q, setQ] = React.useState(sp.get("q") ?? "");

  React.useEffect(() => {
    setQ(sp.get("q") ?? "");
  }, [sp]);

  function go(term: string) {
    const next = new URLSearchParams(sp.toString());
    const v = term.trim();
    if (v) next.set("q", v);
    else next.delete("q");
    next.delete("page");
    const qs = next.toString();
    router.push(qs ? `/search?${qs}` : "/search", { scroll: false });
  }

  return (
    <div className="w-full lg:max-w-md lg:justify-self-end">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go(q);
        }}
        className={cn(
          "group relative flex items-center gap-2 rounded-2xl border border-[color:var(--c-line)]",
          "bg-[var(--c-panel)] p-1.5 pl-4 shadow-[0_1px_0_rgba(255,255,255,0.04)_inset,0_8px_24px_-16px_rgba(0,0,0,0.5)]",
          "transition-colors focus-within:border-primary/50",
        )}
      >
        <Search
          className="pointer-events-none h-5 w-5 shrink-0 text-[color:var(--c-ink-3)] transition-colors group-focus-within:text-primary"
          aria-hidden
        />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Part name, category or OEM #…"
          aria-label="Search parts"
          className="min-w-0 flex-1 bg-transparent py-2.5 text-[0.95rem] text-[color:var(--c-ink)] outline-none placeholder:text-[color:var(--c-ink-3)]"
        />
        {q && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              go("");
            }}
            aria-label="Clear search"
            className="rounded-full p-1.5 text-[color:var(--c-ink-3)] transition-colors hover:text-[color:var(--c-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <button
          type="submit"
          aria-label="Search"
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground",
            "transition-transform duration-150 ease-out hover:scale-[1.04] active:scale-95",
          )}
        >
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <div className="mt-3 flex flex-wrap gap-2">
        <span className="py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-[color:var(--c-ink-3)]">
          Popular
        </span>
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => go(s)}
            className={cn(
              "rounded-full border border-[color:var(--c-line)] bg-[var(--c-panel-2)] px-3 py-1 text-xs font-medium text-[color:var(--c-ink-2)]",
              "transition-colors hover:border-primary/40 hover:text-[color:var(--c-ink)]",
            )}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
