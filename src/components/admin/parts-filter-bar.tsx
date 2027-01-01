"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";

export function PartsFilterBar({
  initialQuery,
  initialCategory,
  categories,
}: {
  initialQuery: string;
  initialCategory: string;
  categories: { slug: string; name: string }[];
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(initialQuery);

  useEffect(() => {
    const t = setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      if (q.trim()) next.set("q", q.trim());
      else next.delete("q");
      next.delete("page");
      router.push(`/admin/parts?${next.toString()}`, { scroll: false });
    }, 280);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  function setCategory(slug: string) {
    const next = new URLSearchParams(params.toString());
    if (slug && slug !== "all") next.set("cat", slug);
    else next.delete("cat");
    next.delete("page");
    router.push(`/admin/parts?${next.toString()}`, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, SKU, MPN, OEM #…"
          className="h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-4 text-sm text-zinc-700 placeholder:text-zinc-400 focus:border-zinc-300 focus:outline-none focus:ring-2 focus:ring-brand-torch/10"
        />
      </div>
      <select
        value={initialCategory || "all"}
        onChange={(e) => setCategory(e.target.value)}
        className="h-11 rounded-xl border border-zinc-200 bg-white px-4 pr-8 text-sm font-medium text-zinc-700 focus:border-zinc-300 focus:outline-none focus:ring-2 focus:ring-brand-torch/10"
      >
        <option value="all">All Categories</option>
        {categories.map((c) => (
          <option key={c.slug} value={c.slug}>
            {c.name}
          </option>
        ))}
      </select>
    </div>
  );
}
