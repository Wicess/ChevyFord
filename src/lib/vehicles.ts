/**
 * Vehicle REFERENCE data for the YMM selector — client-safe, derived entirely
 * from `constants.ts`. No DB import, so it ships in the client bundle for the
 * instant Year/Make/Model picker.
 *
 * Generation-backed makes (Corvette, Mustang) get exact year bounds from the
 * generation tables; other models fall back to a broad modern range. These
 * bounds only shape the dropdown — ACTUAL fitment is always validated against
 * the catalog (Part↔Vehicle fitment rows), so the picker never asserts a part
 * fits. Exact per-model production years are refined when the Vehicle table is
 * seeded (plan step 4).
 */
import {
  MAKES,
  MAKE_URL_SLUG,
  CHEVY_MODELS,
  FORD_MODELS,
  CORVETTE_GENERATIONS,
  MUSTANG_GENERATIONS,
} from "@/lib/constants";
import { slugify } from "@/lib/utils";

export type Make = (typeof MAKES)[number];

export type SavedVehicle = {
  year: number;
  make: Make;
  model: string;
};

const CURRENT_YEAR = new Date().getFullYear();
/** Allow next-model-year ordering (dealers list it before Jan). */
const MAX_YEAR = CURRENT_YEAR + 1;

type GenRange = { code: string; start: number; end: number };

/** Parse "1953–1962" / "2020–present" / "1964½–1973" into numeric bounds. */
function parseGenerations(
  gens: readonly { code: string; years: string }[],
): GenRange[] {
  return gens.map((g) => {
    const [rawStart, rawEnd] = g.years.split(/[–-]/);
    const start = parseInt(rawStart.replace(/[^\d]/g, ""), 10);
    const end = /present/i.test(rawEnd ?? "")
      ? MAX_YEAR
      : parseInt((rawEnd ?? rawStart).replace(/[^\d]/g, ""), 10);
    return { code: g.code, start, end };
  });
}

const CORVETTE_GEN_RANGES = parseGenerations(CORVETTE_GENERATIONS);
const MUSTANG_GEN_RANGES = parseGenerations(MUSTANG_GENERATIONS);

/** Earliest year offered per model. Generation nameplates get their true start. */
function modelStartYear(make: Make, model: string): number {
  if (make === "Chevrolet" && model === "Corvette") {
    return Math.min(...CORVETTE_GEN_RANGES.map((g) => g.start));
  }
  if (make === "Ford" && model === "Mustang") {
    return Math.min(...MUSTANG_GEN_RANGES.map((g) => g.start));
  }
  // Broad modern default for the remaining nameplates (refined at seed time).
  return 1995;
}

export const MAKE_OPTIONS: readonly Make[] = MAKES;

export function getModels(make: Make | ""): readonly string[] {
  if (make === "Chevrolet") return CHEVY_MODELS;
  if (make === "Ford") return FORD_MODELS;
  return [];
}

/** Years newest-first, bounded by the model's start year. */
export function getYears(make: Make | "", model: string): number[] {
  if (!make || !model) return [];
  const start = modelStartYear(make, model);
  const years: number[] = [];
  for (let y = MAX_YEAR; y >= start; y--) years.push(y);
  return years;
}

function genForYear(ranges: GenRange[], year: number): string | null {
  const hit = ranges.find((r) => year >= r.start && year <= r.end);
  return hit?.code ?? null;
}

export function corvetteGenerationForYear(year: number): string | null {
  return genForYear(CORVETTE_GEN_RANGES, year);
}

export function mustangGenerationForYear(year: number): string | null {
  return genForYear(MUSTANG_GEN_RANGES, year);
}

/**
 * Where a chosen vehicle should land. Corvette/Mustang route to their
 * generation hub when the year maps to one; everything else goes to the
 * make/model browse hub. The saved-vehicle cookie carries the full selection,
 * so hubs can badge fitment regardless of the URL.
 */
export function vehicleHref(v: SavedVehicle): string {
  if (v.make === "Chevrolet" && v.model === "Corvette") {
    const gen = corvetteGenerationForYear(v.year);
    if (gen) return `/corvette/${gen.toLowerCase()}`;
    return "/parts/corvette";
  }
  if (v.make === "Ford" && v.model === "Mustang") {
    const gen = mustangGenerationForYear(v.year);
    if (gen) return `/mustang/${slugify(gen)}`;
    return "/parts/ford/mustang";
  }
  return `/parts/${MAKE_URL_SLUG[v.make] ?? slugify(v.make)}/${slugify(v.model)}`;
}

export function vehicleLabel(v: SavedVehicle): string {
  return `${v.year} ${v.make} ${v.model}`;
}
