import type { FitmentInput, PartInput } from "./types";

/** Strip prices ("$700", "700 dollars") from seller text: price never appears in copy. */
export function stripPrice(s: string): string {
  return s
    .replace(/\s*[—–-]?\s*\$\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:obo|firm|shipped))?/gi, "")
    .replace(/\b\d[\d,]*\s?(?:dollars|bucks)\b/gi, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .trim();
}

/** "GREAT CONDITION" shouting becomes "great condition"; tokens with digits (part numbers) stay. */
export function calmCaps(s: string): string {
  return s.replace(/\b[A-Z]{4,}\b/g, (w) => w.toLowerCase());
}

export function cleanListingText(s: string | null | undefined): string {
  return calmCaps(stripPrice((s ?? "").replace(/<[^>]+>/g, " "))).replace(/\s+/g, " ").trim();
}

/** The seller's own words, used as the evidence the gate compares claims against. */
export function listingText(p: PartInput): string {
  return [
    p.name,
    p.brand,
    p.mpn,
    p.oemPartNumber,
    p.shortDescription,
    p.description,
    p.installNotes,
    p.warranty,
    p.specs ? JSON.stringify(p.specs) : "",
    p.fitments.map((f) => `${f.make} ${f.model} ${f.year} ${f.generation ?? ""} ${f.trim ?? ""} ${f.engine ?? ""} ${f.notes ?? ""}`).join(" "),
  ]
    .filter(Boolean)
    .join("\n");
}

function runs(years: number[]): string[] {
  const ys = [...new Set(years)].sort((a, b) => a - b);
  const out: string[] = [];
  let start = 0;
  for (let i = 1; i <= ys.length; i++) {
    if (i === ys.length || ys[i] !== ys[i - 1] + 1) {
      out.push(i - 1 === start ? `${ys[start]}` : `${ys[start]}\u2013${ys[i - 1]}`);
      start = i;
    }
  }
  return out;
}

export type FitGroup = { label: string; years: string; make: string; model: string; generation: string | null; trims: string[]; engines: string[]; notes: string[] };

/** Group fitment rows into "Chevrolet Corvette C6 (2005–2013)" style groups, from the rows only. */
export function fitGroups(fitments: FitmentInput[]): FitGroup[] {
  const m = new Map<string, FitmentInput[]>();
  for (const f of fitments) {
    const k = `${f.make}|${f.model}|${f.generation ?? ""}`;
    m.set(k, [...(m.get(k) ?? []), f]);
  }
  return [...m.values()]
    .map((rows) => {
      const r = rows[0];
      const years = runs(rows.map((x) => x.year)).join(", ");
      const base = `${r.make} ${r.model}${r.generation ? ` ${r.generation}` : ""}`;
      const uniq = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => !!x))];
      return {
        label: `${base} (${years})`,
        years,
        make: r.make,
        model: r.model,
        generation: r.generation,
        trims: uniq(rows.map((x) => x.trim)),
        engines: uniq(rows.map((x) => x.engine)),
        notes: uniq(rows.map((x) => x.notes)),
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Deterministic small integer from a string; picks wording variants per part. */
export function seedOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
