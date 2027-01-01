"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Link as LinkIcon, Search, X } from "lucide-react";

export type LinkProduct = {
  id: string;
  slug: string;
  title: string;
  imageUrl: string | null;
  categoryName: string | null;
  priceCents: number | null;
};

export type LinkCategory = { slug: string; name: string };

/** Fixed storefront destinations; part categories are added from the DB. */
const BASE_TARGETS: { value: string; label: string; sub?: string }[] = [
  { value: "/", label: "Home page" },
  { value: "/parts", label: "Shop all parts", sub: "/parts" },
  { value: "/corvette", label: "Corvette parts", sub: "/corvette" },
  { value: "/mustang", label: "Mustang parts", sub: "/mustang" },
  { value: "/fitment", label: "Find my parts (fitment)", sub: "/fitment" },
  { value: "/guides", label: "Fitment guides", sub: "/guides" },
  { value: "/blog", label: "Blog index", sub: "/blog" },
];

/**
 * Deep-link picker for the announcement form (ported from WHAM). The admin can:
 *   1. Search & select a part → stored as `/parts/{slug}`
 *   2. Pick a shop target (home, a make, a category, guides)
 *   3. Toggle to a raw URL for anything else (custom paths, externals)
 *
 * The selected target is rendered as a card with a thumbnail so the admin
 * sees exactly where the notification will land before they press send.
 */
export function LinkTargetPicker({
  value,
  products,
  categories = [],
  onChange,
}: {
  value: string;
  products: LinkProduct[];
  categories?: LinkCategory[];
  onChange: (next: string) => void;
}) {
  const SPECIAL_TARGETS = useMemo(
    () => [...BASE_TARGETS, ...categories.map((c) => ({ value: `/parts/${c.slug}`, label: c.name, sub: `/parts/${c.slug}` }))],
    [categories],
  );
  const [mode, setMode] = useState<"picker" | "raw">(() => isProductOrSpecial(value, products, categories) ? "picker" : "raw");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const productBySlug = useMemo(() => {
    const m = new Map<string, LinkProduct>();
    for (const p of products) m.set(p.slug, p);
    return m;
  }, [products]);

  const selectedProduct = (() => {
    const m = value.match(/^\/parts\/([^/?#]+)$/);
    if (!m) return null;
    return productBySlug.get(m[1]) ?? null;
  })();
  const selectedSpecial = SPECIAL_TARGETS.find((t) => t.value === value);

  const q = query.trim().toLowerCase();
  const filteredProducts = q
    ? products
        .filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.slug.toLowerCase().includes(q) ||
            (p.categoryName ?? "").toLowerCase().includes(q),
        )
        .slice(0, 8)
    : products.slice(0, 8);

  const filteredSpecial = q
    ? SPECIAL_TARGETS.filter((t) => t.label.toLowerCase().includes(q) || t.value.toLowerCase().includes(q))
    : SPECIAL_TARGETS;

  function pickProduct(slug: string) {
    onChange(`/parts/${slug}`);
    setOpen(false);
    setQuery("");
  }

  function pickSpecial(href: string) {
    onChange(href);
    setOpen(false);
    setQuery("");
  }

  function clear() {
    onChange("");
    setQuery("");
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
          Tap target
        </p>
        <button
          type="button"
          onClick={() => setMode((m) => (m === "picker" ? "raw" : "picker"))}
          className="text-[11px] font-semibold text-brand-torch hover:underline"
        >
          {mode === "picker" ? "Enter custom URL" : "Pick from list"}
        </button>
      </div>

      {mode === "raw" ? (
        <div className="space-y-1.5">
          <div className="relative">
            <LinkIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/70" />
            <input
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="/blog/your-guide — or https://example.com/page"
              className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Use absolute paths (<code>/parts/c6-hood</code>) or full URLs. Leave blank to land on the announcement page.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Selected card */}
          {(selectedProduct || selectedSpecial) && (
            <div className="flex items-center gap-3 rounded-lg border border-brand-torch/30 bg-brand-torch/5 px-3 py-2">
              {selectedProduct ? (
                <>
                  <div className="relative size-10 shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-border">
                    {selectedProduct.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={selectedProduct.imageUrl} alt="" className="size-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {selectedProduct.title}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      /parts/{selectedProduct.slug}
                      {selectedProduct.priceCents !== null
                        ? ` · $${(selectedProduct.priceCents / 100).toFixed(0)}`
                        : ""}
                    </p>
                  </div>
                </>
              ) : selectedSpecial ? (
                <>
                  <div className="grid size-10 shrink-0 place-items-center rounded-md bg-brand-torch/10 text-brand-torch">
                    <LinkIcon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {selectedSpecial.label}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">{selectedSpecial.value}</p>
                  </div>
                </>
              ) : null}
              <button
                type="button"
                onClick={clear}
                aria-label="Clear target"
                className="grid size-7 shrink-0 place-items-center rounded text-muted-foreground/70 transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}

          {/* Picker dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              className="flex h-11 w-full items-center justify-between rounded-lg border border-input bg-background px-3 text-sm font-semibold text-foreground hover:border-brand-torch/50"
            >
              <span className="flex items-center gap-2 text-muted-foreground">
                <Search className="size-4" />
                {selectedProduct || selectedSpecial
                  ? "Change target…"
                  : "Choose a part or shop link…"}
              </span>
              <ChevronDown
                className={`size-4 text-muted-foreground/70 transition-transform ${open ? "rotate-180" : ""}`}
              />
            </button>

            {open && (
              <div className="absolute left-0 right-0 top-full z-20 mt-1.5 max-h-96 overflow-hidden rounded-lg border border-input bg-background shadow-xl">
                <div className="border-b border-border p-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/70" />
                    <input
                      autoFocus
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search parts, categories…"
                      className="h-9 w-full rounded-md border border-input bg-muted pl-8 pr-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-brand-torch focus:bg-background focus:outline-none"
                    />
                  </div>
                </div>

                <div className="max-h-80 overflow-y-auto">
                  {filteredSpecial.length > 0 && (
                    <div>
                      <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70">
                        Shop links
                      </p>
                      {filteredSpecial.map((t) => (
                        <button
                          key={t.value}
                          type="button"
                          onClick={() => pickSpecial(t.value)}
                          className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-muted"
                        >
                          <div className="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                            <LinkIcon className="size-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {t.label}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">{t.value}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {filteredProducts.length > 0 && (
                    <div className="border-t border-border">
                      <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70">
                        Parts
                      </p>
                      {filteredProducts.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => pickProduct(p.slug)}
                          className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-muted"
                        >
                          <div className="relative size-8 shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-border">
                            {p.imageUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={p.imageUrl} alt="" className="size-full object-cover" loading="lazy" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {p.title}
                            </p>
                            {p.categoryName && (
                              <p className="truncate text-[11px] text-muted-foreground">{p.categoryName}</p>
                            )}
                          </div>
                          {p.priceCents !== null && (
                            <span className="shrink-0 text-xs font-bold tabular-nums text-foreground/80">
                              ${(p.priceCents / 100).toFixed(0)}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  {filteredProducts.length === 0 && filteredSpecial.length === 0 && (
                    <p className="px-3 py-6 text-center text-xs text-muted-foreground/70">
                      No matches for &ldquo;{query}&rdquo;.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            Default lands on the announcement page if no target is set.
          </p>
        </div>
      )}
    </div>
  );
}

function isProductOrSpecial(value: string, products: LinkProduct[], categories: LinkCategory[]): boolean {
  if (!value) return true;
  if (BASE_TARGETS.some((t) => t.value === value)) return true;
  const m = value.match(/^\/parts\/([^/?#]+)$/);
  if (m && categories.some((c) => c.slug === m[1])) return true;
  if (m && products.some((p) => p.slug === m[1])) return true;
  return false;
}
