import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import {
  visibilityWhere,
  PART_CARD_SELECT,
  toPartCard,
  type PartCard,
} from "@/lib/catalog";
import { generationContent, type GenerationContent } from "@/lib/generation-content";

/**
 * Generation hub-and-spoke pages (the primary generation SEO surface).
 *
 * A hub is only marked INDEXABLE when it has at least MIN_HUB_PARTS visible
 * fitting parts — thin "generation with no parts" pages hurt crawl budget and
 * read as doorway pages (the Bing thin-content rule). Below the threshold the
 * page still renders (so nav links never dead-end), but with robots noindex.
 *
 * Because the part count runs under the same catalog visibility as the rest of
 * the store, in production NOTHING is indexable until the owner activates the
 * draft catalog — exactly the behaviour we want for an unlaunched store.
 *
 * Canonical product URLs stay flat (`/parts/[slug]`); these hubs LINK to them.
 */
export const MIN_HUB_PARTS = 3;

export type Marque = "corvette" | "mustang";

export type GenDef = { slug: string; code: string; label: string; years: string; y0: number; y1: number };

const CORVETTE_GENS: GenDef[] = [
  { slug: "c1", code: "C1", label: "C1 Corvette", years: "1953–1962", y0: 1953, y1: 1962 },
  { slug: "c2", code: "C2", label: "C2 Corvette", years: "1963–1967", y0: 1963, y1: 1967 },
  { slug: "c3", code: "C3", label: "C3 Corvette", years: "1968–1982", y0: 1968, y1: 1982 },
  { slug: "c4", code: "C4", label: "C4 Corvette", years: "1984–1996", y0: 1984, y1: 1996 },
  { slug: "c5", code: "C5", label: "C5 Corvette", years: "1997–2004", y0: 1997, y1: 2004 },
  { slug: "c6", code: "C6", label: "C6 Corvette", years: "2005–2013", y0: 2005, y1: 2013 },
  { slug: "c7", code: "C7", label: "C7 Corvette", years: "2014–2019", y0: 2014, y1: 2019 },
  { slug: "c8", code: "C8", label: "C8 Corvette", years: "2020–present", y0: 2020, y1: 2100 },
];

const MUSTANG_GENS: GenDef[] = [
  { slug: "gen-1", code: "Gen 1", label: "Classic Mustang", years: "1964½–1973", y0: 1964, y1: 1973 },
  { slug: "mustang-ii", code: "Mustang II", label: "Mustang II", years: "1974–1978", y0: 1974, y1: 1978 },
  { slug: "fox-body", code: "Fox-body", label: "Fox-body Mustang", years: "1979–1993", y0: 1979, y1: 1993 },
  { slug: "sn95", code: "SN95", label: "SN95 Mustang", years: "1994–2004", y0: 1994, y1: 2004 },
  { slug: "s197", code: "S197", label: "S197 Mustang", years: "2005–2014", y0: 2005, y1: 2014 },
  { slug: "s550", code: "S550", label: "S550 Mustang", years: "2015–2023", y0: 2015, y1: 2023 },
  { slug: "s650", code: "S650", label: "S650 Mustang", years: "2024–present", y0: 2024, y1: 2100 },
];

export const MARQUE_MODEL: Record<Marque, { make: string; model: string }> = {
  corvette: { make: "Chevrolet", model: "Corvette" },
  mustang: { make: "Ford", model: "Mustang" },
};

export function gensFor(marque: Marque): GenDef[] {
  return marque === "corvette" ? CORVETTE_GENS : MUSTANG_GENS;
}

export function generationSlugs(marque: Marque): string[] {
  return gensFor(marque).map((g) => g.slug);
}

export type GenerationHub = {
  marque: Marque;
  make: string;
  model: string;
  gen: GenDef;
  content: GenerationContent | null;
  parts: PartCard[];
  count: number;
  indexable: boolean;
  /** Category slugs present among the fitting parts, for in-hub facet links. */
  categories: { name: string; slug: string; count: number }[];
  prev: GenDef | null;
  next: GenDef | null;
};

export function partsWhere(make: string, model: string, g: GenDef) {
  return {
    ...visibilityWhere(),
    fitments: { some: { vehicle: { make, model, year: { gte: g.y0, lte: g.y1 } } } },
  };
}

/** Resolve a single generation hub, or null if the slug is unknown.
 *  Request-cached so generateMetadata and the page share one query pass. */
export const getGenerationHub = cache(async function getGenerationHub(
  marque: Marque,
  slug: string,
): Promise<GenerationHub | null> {
  const gens = gensFor(marque);
  const idx = gens.findIndex((g) => g.slug === slug);
  if (idx === -1) return null;
  const gen = gens[idx];
  const { make, model } = MARQUE_MODEL[marque];
  const where = partsWhere(make, model, gen);

  const [rows, count, catGroups] = await Promise.all([
    db.part.findMany({ where, orderBy: { createdAt: "desc" }, take: 48, select: PART_CARD_SELECT }),
    db.part.count({ where }),
    db.part.groupBy({ by: ["categoryId"], where, _count: true }),
  ]);

  // Resolve category names for the facet strip.
  const catIds = catGroups.map((c) => c.categoryId).filter((x): x is string => !!x);
  const cats = catIds.length
    ? await db.partCategory.findMany({
        where: { id: { in: catIds } },
        select: { id: true, name: true, slug: true },
      })
    : [];
  const catById = new Map(cats.map((c) => [c.id, c]));
  const categories = catGroups
    .filter((c) => c.categoryId && catById.has(c.categoryId))
    .map((c) => {
      const cat = catById.get(c.categoryId as string)!;
      return { name: cat.name, slug: cat.slug, count: c._count };
    })
    .sort((a, b) => b.count - a.count);

  return {
    marque,
    make,
    model,
    gen,
    content: generationContent(marque, slug),
    parts: rows.map(toPartCard),
    count,
    indexable: count >= MIN_HUB_PARTS,
    categories,
    prev: idx > 0 ? gens[idx - 1] : null,
    next: idx < gens.length - 1 ? gens[idx + 1] : null,
  };
});

export type GenerationSummary = GenDef & { count: number; indexable: boolean };

/** All generations for a marque with their visible part counts (marque landing). */
export async function listGenerationSummaries(marque: Marque): Promise<GenerationSummary[]> {
  const gens = gensFor(marque);
  const { make, model } = MARQUE_MODEL[marque];
  const counts = await Promise.all(
    gens.map((g) => db.part.count({ where: partsWhere(make, model, g) })),
  );
  return gens.map((g, i) => ({ ...g, count: counts[i], indexable: counts[i] >= MIN_HUB_PARTS }));
}

export function marqueModelHref(marque: Marque): string {
  const { make, model } = MARQUE_MODEL[marque];
  return `/parts/${make.toLowerCase()}/${model.toLowerCase()}`;
}
