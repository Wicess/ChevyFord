"use client";

import { useState } from "react";
import { X } from "lucide-react";

/** Normalise to the slug form the storefront uses for tags (`ford-mustang`). */
function normalise(tag: string): string {
  return tag
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/**
 * Chip input for post tags. Tags are plain strings on the post; the first tag
 * is the post's primary topic (badge + related posts + auto-picked parts), so
 * suggestions from existing posts are offered to keep the vocabulary tight.
 */
export function TagInput({
  value,
  onChange,
  suggestions = [],
}: {
  value: string[];
  onChange: (next: string[]) => void;
  suggestions?: string[];
}) {
  const [draft, setDraft] = useState("");

  function add(raw: string) {
    const next = raw
      .split(",")
      .map(normalise)
      .filter((t) => t && !value.includes(t));
    if (next.length) onChange([...value, ...next]);
    setDraft("");
  }

  const q = normalise(draft);
  const matches = suggestions.filter((s) => !value.includes(s) && (!q || s.includes(q))).slice(0, 8);

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((t, i) => (
            <li
              key={t}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                i === 0 ? "bg-brand-carbon text-white" : "bg-zinc-100 text-zinc-700"
              }`}
              title={i === 0 ? "Primary topic" : undefined}
            >
              {t}
              <button
                type="button"
                onClick={() => onChange(value.filter((v) => v !== t))}
                aria-label={`Remove ${t}`}
                className="grid size-4 place-items-center rounded-full opacity-70 hover:opacity-100"
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            if (draft.trim()) add(draft);
          } else if (e.key === "Backspace" && !draft && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => draft.trim() && add(draft)}
        placeholder="Add a tag and press Enter"
        className="h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm placeholder:text-zinc-400 focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
      />
      {matches.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {matches.map((s) => (
            <button
              key={s}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(s)}
              className="rounded-full border border-dashed border-zinc-300 px-2 py-0.5 text-[11px] text-zinc-600 hover:border-brand-torch hover:text-brand-torch"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
      <p className="text-[11px] text-zinc-500">The first tag is the primary topic.</p>
    </div>
  );
}
