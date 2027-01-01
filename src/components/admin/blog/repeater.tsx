"use client";

import { Plus, X } from "lucide-react";

/**
 * Generic "add another row" repeater used for both the Resources &
 * References list and the FAQ schema list. Two text inputs per row,
 * label/URL or question/answer — controllable via the labels prop.
 */
type Row = { a: string; b: string };

export function PairRepeater({
  value,
  onChange,
  labelA,
  labelB,
  placeholderA,
  placeholderB,
  multilineB,
  addLabel,
}: {
  value: Row[];
  onChange: (next: Row[]) => void;
  labelA: string;
  labelB: string;
  placeholderA?: string;
  placeholderB?: string;
  multilineB?: boolean;
  addLabel: string;
}) {
  function add() {
    onChange([...value, { a: "", b: "" }]);
  }
  function remove(idx: number) {
    onChange(value.filter((_, i) => i !== idx));
  }
  function patch(idx: number, key: keyof Row, v: string) {
    onChange(value.map((row, i) => (i === idx ? { ...row, [key]: v } : row)));
  }

  return (
    <div className="space-y-2">
      {value.map((row, i) => (
        <div
          key={i}
          className="grid grid-cols-1 gap-2 rounded-lg border border-zinc-200 bg-zinc-50/60 p-2 sm:grid-cols-[1fr_2fr_auto]"
        >
          <input
            type="text"
            value={row.a}
            onChange={(e) => patch(i, "a", e.target.value)}
            placeholder={placeholderA ?? labelA}
            aria-label={labelA}
            className="h-9 rounded-md border border-zinc-200 bg-white px-3 text-sm text-brand-carbon placeholder:text-zinc-400 focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
          />
          {multilineB ? (
            <textarea
              value={row.b}
              onChange={(e) => patch(i, "b", e.target.value)}
              placeholder={placeholderB ?? labelB}
              aria-label={labelB}
              rows={2}
              className="min-h-9 resize-none rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-sm text-brand-carbon placeholder:text-zinc-400 focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
            />
          ) : (
            <input
              type="text"
              value={row.b}
              onChange={(e) => patch(i, "b", e.target.value)}
              placeholder={placeholderB ?? labelB}
              aria-label={labelB}
              className="h-9 rounded-md border border-zinc-200 bg-white px-3 text-sm text-brand-carbon placeholder:text-zinc-400 focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
            />
          )}
          <button
            type="button"
            onClick={() => remove(i)}
            aria-label={`Remove row ${i + 1}`}
            className="grid size-9 place-items-center rounded-md text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={add}
        className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-zinc-300 px-3 py-1.5 text-xs font-semibold text-zinc-600 transition-colors hover:border-zinc-400 hover:bg-zinc-50 hover:text-brand-carbon"
      >
        <Plus className="size-3.5" /> {addLabel}
      </button>
    </div>
  );
}
