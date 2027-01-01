import "server-only";
import { unstable_cache } from "next/cache";
import { Prisma, PartCondition } from "@prisma/client";
import { db } from "@/lib/db";
import { featureFlags } from "@/lib/env";
import { slugify } from "@/lib/utils";
import { MAKES, MAKE_URL_SLUG, PART_CATEGORIES, PART_COLLECTIONS } from "@/lib/constants";

/**
 * Public catalog queries. Visibility is gated: only `active` (owner-approved)
 * parts are public, unless CATALOG_PREVIEW is on (private draft preview).
 *
 * Read paths are wrapped in `unstable_cache` (5-min TTL + tags). This serves
 * two goals at once: pages render from cache instead of hitting Postgres on
 * every view (faster), and Neon stays suspended far longer (lower bill). Admin
 * part edits bust the cache via revalidateTag(PARTS_TAG / partTag(slug)); the
 * TTL is the safety net for out-of-band DB changes (e.g. the go-live script).
 * Only date-free selects are cached — unstable_cache JSON-serializes results,
 * and nothing downstream reads Date fields off these rows.
 */
export const PARTS_TAG = "parts";
export const partTag = (slug: string) => `part:${slug}`;
const CATALOG_TTL = 300;
export function visibilityWhere(): Prisma.PartWhereInput {
  // A part with no price can't be bought — it showed as "$0.00 · Buy now" — so
  // it stays off the storefront even when marked active, until it's priced.
  return featureFlags.catalogPreview ? {} : { active: true, priceCents: { gt: 0 } };
}

export type SortKey = "newest" | "price-asc" | "price-desc" | "name";

export type ListOpts = {
  q?: string;
  categorySlug?: string;
  make?: string;
  model?: string;
  generation?: string;
  conditions?: string[];
  minCents?: number;
  maxCents?: number;
  sort?: SortKey;
  page?: number;
  pageSize?: number;
};

const PAGE_SIZE = 24;

export type PartCard = {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  compareAtCents: number | null;
  condition: string;
  stock: number;
  image: { url: string; alt: string } | null;
  fitmentLabel: string | null;
};

function orderBy(sort: SortKey = "newest"): Prisma.PartOrderByWithRelationInput {
  switch (sort) {
    case "price-asc":
      return { priceCents: "asc" };
    case "price-desc":
      return { priceCents: "desc" };
    case "name":
      return { name: "asc" };
    default:
      return { createdAt: "desc" };
  }
}

function buildWhere(opts: ListOpts): Prisma.PartWhereInput {
  const and: Prisma.PartWhereInput[] = [visibilityWhere()];

  if (opts.q?.trim()) {
    const q = opts.q.trim();
    and.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { brand: { contains: q, mode: "insensitive" } },
        { oemPartNumber: { contains: q, mode: "insensitive" } },
        { mpn: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (opts.categorySlug) and.push({ category: { slug: opts.categorySlug } });
  if (opts.conditions?.length) {
    const valid = opts.conditions.filter((c): c is PartCondition =>
      (Object.values(PartCondition) as string[]).includes(c),
    );
    if (valid.length) and.push({ condition: { in: valid } });
  }
  if (opts.minCents != null) and.push({ priceCents: { gte: opts.minCents } });
  if (opts.maxCents != null) and.push({ priceCents: { lte: opts.maxCents } });

  // Fitment-based filters (make/model/generation) go through the join.
  const vehicle: Prisma.VehicleWhereInput = {};
  if (opts.make) vehicle.make = { equals: opts.make, mode: "insensitive" };
  if (opts.model) vehicle.model = { equals: opts.model, mode: "insensitive" };
  if (opts.generation) vehicle.generation = { equals: opts.generation, mode: "insensitive" };
  if (Object.keys(vehicle).length) and.push({ fitments: { some: { vehicle } } });

  return { AND: and };
}

/** Compact "2014–2019 Corvette" style label from a part's fitments. */
/** Prisma select producing exactly the fields a PartCard needs. */
export const PART_CARD_SELECT = {
  id: true,
  slug: true,
  name: true,
  priceCents: true,
  compareAtCents: true,
  condition: true,
  stock: true,
  images: { orderBy: { position: "asc" }, take: 1, select: { url: true, alt: true } },
  fitments: { select: { vehicle: { select: { make: true, model: true, year: true } } } },
} satisfies Prisma.PartSelect;

type PartCardRow = {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  compareAtCents: number | null;
  condition: string;
  stock: number;
  images: { url: string; alt: string | null }[];
  fitments: { vehicle: { make: string; model: string; year: number } }[];
};

/** Map a PART_CARD_SELECT row to the client PartCard shape. */
export function toPartCard(r: PartCardRow): PartCard {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    priceCents: r.priceCents,
    compareAtCents: r.compareAtCents,
    condition: r.condition,
    stock: r.stock,
    image: r.images[0] ? { url: r.images[0].url, alt: r.images[0].alt ?? r.name } : null,
    fitmentLabel: fitmentLabel(r.fitments),
  };
}

export function fitmentLabel(
  fitments: { vehicle: { make: string; model: string; year: number } }[],
): string | null {
  if (!fitments.length) return null;
  // Pick the most common model.
  const byModel = new Map<string, { make: string; years: number[] }>();
  for (const f of fitments) {
    const key = f.vehicle.model;
    const e = byModel.get(key) ?? { make: f.vehicle.make, years: [] };
    e.years.push(f.vehicle.year);
    byModel.set(key, e);
  }
  const top = [...byModel.entries()].sort((a, b) => b[1].years.length - a[1].years.length)[0];
  const [model, { years }] = top;
  const lo = Math.min(...years);
  const hi = Math.max(...years);
  const range = lo === hi ? `${lo}` : `${lo}–${hi}`;
  const extra = byModel.size > 1 ? ` +${byModel.size - 1} more` : "";
  return `${range} ${model}${extra}`;
}

export async function listParts(opts: ListOpts): Promise<{
  parts: PartCard[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  return unstable_cache(
    async () => {
      const page = Math.max(1, opts.page ?? 1);
      const pageSize = opts.pageSize ?? PAGE_SIZE;
      const where = buildWhere(opts);

      const [rows, total] = await Promise.all([
        db.part.findMany({
          where,
          orderBy: orderBy(opts.sort),
          skip: (page - 1) * pageSize,
          take: pageSize,
          select: PART_CARD_SELECT,
        }),
        db.part.count({ where }),
      ]);

      const parts: PartCard[] = rows.map(toPartCard);
      return { parts, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
    },
    ["listParts", JSON.stringify(opts)],
    { tags: [PARTS_TAG], revalidate: CATALOG_TTL },
  )();
}

export async function getPartBySlug(slug: string) {
  return unstable_cache(
    () =>
      db.part.findFirst({
        where: { slug, ...visibilityWhere() },
        include: {
          category: true,
          images: { orderBy: { position: "asc" } },
          fitments: {
            include: { vehicle: true },
            orderBy: [
              { vehicle: { make: "asc" } },
              { vehicle: { model: "asc" } },
              { vehicle: { year: "desc" } },
            ],
          },
        },
      }),
    ["getPartBySlug", slug],
    { tags: [PARTS_TAG, partTag(slug)], revalidate: CATALOG_TTL },
  )();
}

export async function getRelatedParts(partId: string, categoryId: string | null, limit = 4) {
  if (!categoryId) return [];
  return unstable_cache(
    async () => {
      const rows = await db.part.findMany({
        where: { ...visibilityWhere(), categoryId, NOT: { id: partId } },
        take: limit,
        orderBy: { createdAt: "desc" },
        select: PART_CARD_SELECT,
      });
      return rows.map(toPartCard);
    },
    ["getRelatedParts", partId, categoryId ?? "", String(limit)],
    { tags: [PARTS_TAG], revalidate: CATALOG_TTL },
  )();
}

/* ---- blog → product bridge ---- */

/** Blog-tag → category slug. Lets a guide surface the parts it's actually about. */
const TAG_TO_CATEGORY: Record<string, string> = {
  brakes: "brakes",
  suspension: "suspension-steering",
  "suspension-steering": "suspension-steering",
  steering: "suspension-steering",
  exhaust: "exhaust",
  interior: "interior",
  electrical: "electrical",
  lighting: "electrical",
  cooling: "cooling",
  "wheels-tires": "wheels-tires",
  wheels: "wheels-tires",
  tires: "wheels-tires",
  performance: "performance",
  engine: "engine",
  transmission: "transmission-drivetrain",
  "transmission-drivetrain": "transmission-drivetrain",
  drivetrain: "transmission-drivetrain",
  "body-exterior": "bumpers-aero",
  exterior: "bumpers-aero",
  aero: "bumpers-aero",
  bumpers: "bumpers-aero",
  hoods: "hoods",
  hood: "hoods",
  fenders: "fenders-body-panels",
  roofs: "roofs-tops",
  accessories: "accessories",
};

/** Blog-tag → vehicle model (preferred filter — a guide is usually model-specific). */
const TAG_TO_MODEL: Record<string, string> = {
  corvette: "Corvette",
  camaro: "Camaro",
  silverado: "Silverado",
  mustang: "Mustang",
  "f-150": "F-150",
  f150: "F-150",
  bronco: "Bronco",
};

/** Blog-tag → vehicle make (used only when no model tag is present). */
const TAG_TO_MAKE: Record<string, string> = {
  ford: "Ford",
  chevrolet: "Chevrolet",
  chevy: "Chevrolet",
};

const GENERATION_TAG = /^(c[1-8]|s550|s650|s197|sn95|fox-?body)$/i;

/**
 * Real, in-stock parts for a blog guide, matched from its tags (vehicle +
 * category + generation). Tries the most specific combination, then relaxes,
 * so a guide always surfaces relevant inventory it can link to — the blog→product
 * half of the internal-link mesh. Returns [] when nothing in stock matches.
 */
export async function getGuideParts(tags: string[], limit = 6): Promise<PartCard[]> {
  const lower = tags.map((t) => t.toLowerCase());
  const categorySlug = lower.map((t) => TAG_TO_CATEGORY[t]).find(Boolean);
  const model = lower.map((t) => TAG_TO_MODEL[t]).find(Boolean);
  const make = model ? undefined : lower.map((t) => TAG_TO_MAKE[t]).find(Boolean);
  const generation = model ? lower.find((t) => GENERATION_TAG.test(t)) : undefined;

  const attempts: ListOpts[] = [
    { categorySlug, model, make, generation },
    { categorySlug, model, make },
    { model, make, generation },
    { categorySlug },
    { model, make },
  ];

  let best: PartCard[] = [];
  for (const base of attempts) {
    if (!base.categorySlug && !base.model && !base.make && !base.generation) continue;
    const { parts } = await listParts({ ...base, sort: "newest", pageSize: 24 });
    const inStock = parts.filter((p) => p.stock > 0);
    if (inStock.length >= 3) return inStock.slice(0, limit);
    if (inStock.length > best.length) best = inStock;
  }
  return best.slice(0, limit);
}

/** Hand-picked parts for a guide, in the author's order. Only parts that are
 *  visible on the store come back, so an unpublished or unpriced pick simply
 *  drops out instead of showing a dead card. */
export async function getPartsBySlugs(slugs: string[]): Promise<PartCard[]> {
  if (!slugs.length) return [];
  const rows = await db.part.findMany({
    where: { ...visibilityWhere(), slug: { in: slugs } },
    select: PART_CARD_SELECT,
  });
  const bySlug = new Map(rows.map((r) => [r.slug, toPartCard(r)]));
  return slugs.map((s) => bySlug.get(s)).filter((p): p is PartCard => Boolean(p));
}

/** Categories that actually have visible parts, with counts (for filter UI). */
export async function getCategoriesWithCounts() {
  return unstable_cache(
    async () => {
      // Admin "Position" (sortOrder) first, then name.
      const cats = await db.partCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
      const counts = await db.part.groupBy({
        by: ["categoryId"],
        where: visibilityWhere(),
        _count: { _all: true },
      });
      const countMap = new Map(counts.map((c) => [c.categoryId, c._count._all]));
      return cats
        .map((c) => ({ name: c.name, slug: c.slug, count: countMap.get(c.id) ?? 0 }))
        .filter((c) => c.count > 0);
    },
    ["getCategoriesWithCounts"],
    { tags: [PARTS_TAG], revalidate: CATALOG_TTL },
  )();
}

/** One category's admin-editable fields (name, copy, SEO), cached with the catalog. */
export async function getCategoryBySlug(slug: string) {
  return unstable_cache(
    async () =>
      db.partCategory.findUnique({
        where: { slug },
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          metaTitle: true,
          metaDescription: true,
          heroImageUrl: true,
        },
      }),
    ["getCategoryBySlug", slug],
    { tags: [PARTS_TAG], revalidate: CATALOG_TTL },
  )();
}

/* ---- segment resolution for /parts/[seg] ---- */

const MAKE_SLUGS = new Set(MAKES.map((m) => MAKE_URL_SLUG[m] ?? slugify(m)));
const CATEGORY_SLUGS = new Set([...PART_CATEGORIES, ...PART_COLLECTIONS].map((c) => slugify(c)));

export type Segment =
  | { type: "make"; make: string; makeSlug: string }
  | { type: "category"; slug: string }
  | { type: "product"; slug: string }
  | { type: "unknown" };

export function classifySegment(seg: string): Segment {
  const s = seg.toLowerCase();
  if (MAKE_SLUGS.has(s)) {
    const make = MAKES.find((m) => (MAKE_URL_SLUG[m] ?? slugify(m)) === s)!;
    return { type: "make", make, makeSlug: s };
  }
  if (CATEGORY_SLUGS.has(s)) return { type: "category", slug: s };
  return { type: "product", slug: seg };
}

export function makeFromSlug(slug: string): string | null {
  return MAKES.find((m) => (MAKE_URL_SLUG[m] ?? slugify(m)) === slug.toLowerCase()) ?? null;
}

/** Build ListOpts from raw URL search params (query-string facets). */
export function optsFromSearchParams(
  sp: Record<string, string | string[] | undefined>,
): ListOpts {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const toCents = (v: string | undefined) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : undefined;
  };
  const sort = one(sp.sort);
  return {
    q: one(sp.q) || undefined,
    categorySlug: one(sp.category) || undefined,
    conditions: (one(sp.condition) ?? "").split(",").filter(Boolean),
    minCents: toCents(one(sp.min)),
    maxCents: toCents(one(sp.max)),
    sort: (["newest", "price-asc", "price-desc", "name"].includes(sort ?? "")
      ? sort
      : "newest") as SortKey,
    page: Math.max(1, Number(one(sp.page)) || 1),
  };
}
