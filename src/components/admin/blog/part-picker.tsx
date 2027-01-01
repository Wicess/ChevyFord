"use client";

import { useMemo, useState } from "react";
import { GripVertical, Search, X } from "lucide-react";

export type PartPickerItem = {
  id: string;
  slug: string;
  title: string;
  imageUrl: string | null;
  categoryName: string | null;
  priceCents: number | null;
};

/**
 * Multi-select part picker for the blog editor ("Parts in this guide").
 * The catalog is preloaded by the server and filtered client-side by name /
 * slug / category. Items are keyed by slug (id === slug). Selected parts show
 * in order with a position number; that's the order they render under the
 * article.
 */
export function PartPicker({
  parts: products,
  value,
  onChange,
  minRequired = 0,
}: {
  parts: PartPickerItem[];
  value: string[];
  onChange: (next: string[]) => void;
  minRequired?: number;
}) {
  const [query, setQuery] = useState("");

  const byId = useMemo(() => {
    const m = new Map<string, PartPickerItem>();
    for (const p of products) m.set(p.id, p);
    return m;
  }, [products]);

  const selected = value.map((id) => byId.get(id)).filter(Boolean) as PartPickerItem[];

  const q = query.trim().toLowerCase();
  const filtered = q
    ? products
        .filter((p) => !value.includes(p.id))
        .filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.slug.toLowerCase().includes(q) ||
            (p.categoryName ?? "").toLowerCase().includes(q),
        )
        .slice(0, 12)
    : [];

  function add(id: string) {
    if (!value.includes(id)) onChange([...value, id]);
    setQuery("");
  }
  function remove(id: string) {
    onChange(value.filter((v) => v !== id));
  }
  function move(from: number, to: number) {
    if (to < 0 || to >= value.length) return;
    const next = [...value];
    const [moved] = next.splice(from, 1);
    if (!moved) return;
    next.splice(to, 0, moved);
    onChange(next);
  }

  const short = Math.max(0, minRequired - value.length);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search parts by name, slug, or category…"
          className="h-11 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-sm text-brand-carbon placeholder:text-zinc-400 focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
        />
        {filtered.length > 0 && (
          <div className="absolute left-0 right-0 top-full z-10 mt-1.5 max-h-72 overflow-y-auto rounded-lg border border-zinc-200 bg-white shadow-lg">
            {filtered.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => add(p.id)}
                className="flex w-full items-center gap-3 border-b border-zinc-100 px-3 py-2 text-left transition-colors last:border-0 hover:bg-zinc-50"
              >
                <div className="relative size-9 shrink-0 overflow-hidden rounded-md bg-zinc-100 ring-1 ring-zinc-200">
                  {p.imageUrl && (
                    <img src={p.imageUrl} alt="" className="size-full object-cover" loading="lazy" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-brand-carbon">{p.title}</p>
                  {p.categoryName && (
                    <p className="truncate text-[11px] text-zinc-500">{p.categoryName}</p>
                  )}
                </div>
                {p.priceCents !== null && (
                  <span className="text-xs font-bold tabular-nums text-zinc-700">
                    ${(p.priceCents / 100).toFixed(0)}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      <p
        className={
          short > 0
            ? "text-[11px] font-bold uppercase tracking-wider text-amber-700"
            : "text-[11px] font-bold uppercase tracking-wider text-emerald-600"
        }
      >
        {short > 0
          ? `Pick ${short} more part${short === 1 ? "" : "s"} (min ${minRequired})`
          : value.length === 0
            ? "None picked — parts are chosen from the tags automatically"
            : `✓ ${value.length} part${value.length === 1 ? "" : "s"} selected`}
      </p>

      {selected.length > 0 && (
        <ul className="grid grid-cols-1 gap-2">
          {selected.map((p, i) => (
            <li
              key={p.id}
              className="flex min-w-0 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2 py-2 sm:gap-3 sm:px-3"
            >
              <span className="grid size-6 shrink-0 cursor-grab place-items-center rounded text-zinc-300">
                <GripVertical className="size-4" />
              </span>
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-carbon text-[10px] font-bold text-white">
                {i + 1}
              </span>
              <div className="relative size-10 shrink-0 overflow-hidden rounded-md bg-zinc-100 ring-1 ring-zinc-200">
                {p.imageUrl && (
                  <img src={p.imageUrl} alt="" className="size-full object-cover" loading="lazy" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-brand-carbon">{p.title}</p>
                {p.categoryName && (
                  <p className="truncate text-[11px] text-zinc-500">{p.categoryName}</p>
                )}
              </div>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => move(i, i - 1)}
                  disabled={i === 0}
                  aria-label="Move up"
                  className="grid size-7 place-items-center rounded text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-brand-carbon disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => move(i, i + 1)}
                  disabled={i === selected.length - 1}
                  aria-label="Move down"
                  className="grid size-7 place-items-center rounded text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-brand-carbon disabled:opacity-30"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => remove(p.id)}
                  aria-label={`Remove ${p.title}`}
                  className="grid size-7 place-items-center rounded text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
