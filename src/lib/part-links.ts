import "server-only";
import { unstable_cache } from "next/cache";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { visibilityWhere, fitmentLabel, getCategoriesWithCounts, PARTS_TAG } from "@/lib/catalog";
import {
  MIN_HUB_PARTS,
  MARQUE_MODEL,
  gensFor,
  partsWhere,
  type GenDef,
  type Marque,
} from "@/lib/fitment-pages";
import { CHEVY_MODELS, FORD_MODELS } from "@/lib/constants";
import { listPublishedPosts } from "@/lib/blog";
import { readPartContent } from "@/lib/part-content";
import { pingIndexNow } from "@/lib/indexnow";
import { slugify } from "@/lib/utils";

/**
 * Internal-link mesh for part pages (and reverse links back from hubs, categories, guides).
 *
 * RULES (so the mesh stays useful and never becomes a link farm):
 *  1. Only link to pages that exist and are indexable: parts must be visible (`visibilityWhere`),
 *     generation and model hubs only when >= MIN_HUB_PARTS visible parts fit (the same gate that
 *     makes the hub indexable and puts it in the sitemap), categories only when they hold parts.
 *  2. Never link a page to itself, and never repeat a target within one part page.
 *  3. Caps: 6 same-vehicle parts, 4 same-category, 4 complementary, 4 hubs, 1 category link,
 *     3 guides. A group with no members renders nothing.
 *  4. Anchor text is the part / hub / guide name (descriptive), with the vehicle fitment as detail.
 *  5. Ranking: featured first, then newest. Variety: max 2 parts per category in mixed groups.
 *  6. Guides are matched on title / tags / excerpt (whole-word) against content.linkTopics, the
 *     category name, and the generation / model names. A single weak excerpt mention is not enough.
 *
 * Everything is cached 5 minutes under PARTS_TAG (same as the catalogue), so the mesh costs the
 * database nothing between edits.
 */

const TTL = 300;
const PART_LIMITS = { vehicle: 6, category: 4, complementary: 4, hubs: 4, guides: 3 } as const;

export type LinkItem = { href: string; label: string; detail?: string };
export type LinkGroup = { key: string; heading: string; items: LinkItem[]; more?: LinkItem };

/** Categories that naturally go together (by category slug). Curated, deliberately small. */
const COMPLEMENTARY: Record<string, string[]> = {
  exhaust: ["performance", "engine"],
  performance: ["exhaust", "engine", "transmission-drivetrain"],
  engine: ["cooling", "fluids-maintenance", "performance"],
  cooling: ["engine", "fluids-maintenance"],
  brakes: ["wheels-tires", "suspension-steering"],
  "wheels-tires": ["brakes", "suspension-steering"],
  "suspension-steering": ["wheels-tires", "brakes"],
  "transmission-drivetrain": ["engine", "performance", "fluids-maintenance"],
  electrical: ["engine", "interior"],
  hoods: ["bumpers-aero", "fenders-body-panels", "performance"],
  "roofs-tops": ["interior", "fenders-body-panels"],
  "fenders-body-panels": ["bumpers-aero", "wheels-tires", "hoods"],
  "bumpers-aero": ["fenders-body-panels", "wheels-tires", "hoods"],
  interior: ["roofs-tops", "electrical"],
  "fluids-maintenance": ["engine", "cooling", "transmission-drivetrain"],
};

type Vehicle = { make: string; model: string; year: number };
type Lite = { id: string; slug: string; name: string; categoryId: string | null; fitments: { vehicle: Vehicle }[] };

const LITE_SELECT = {
  id: true,
  slug: true,
  name: true,
  categoryId: true,
  fitments: { select: { vehicle: { select: { make: true, model: true, year: true } } } },
} satisfies Prisma.PartSelect;

const ORDER: Prisma.PartOrderByWithRelationInput[] = [{ featured: "desc" }, { createdAt: "desc" }];

function toItem(p: Lite): LinkItem {
  return { href: `/parts/${p.slug}`, label: p.name, detail: fitmentLabel(p.fitments) ?? undefined };
}

/** Max `perCat` per category, up to `limit`, preserving rank order. */
function diversify(rows: Lite[], limit: number, perCat = 2): Lite[] {
  const used = new Map<string, number>();
  const out: Lite[] = [];
  for (const r of rows) {
    const k = r.categoryId ?? "none";
    if ((used.get(k) ?? 0) >= perCat) continue;
    used.set(k, (used.get(k) ?? 0) + 1);
    out.push(r);
    if (out.length >= limit) break;
  }
  return out;
}

/* ---------- hub gating ---------- */

const genCount = (marque: Marque, slug: string) =>
  unstable_cache(
    async () => {
      const gen = gensFor(marque).find((g) => g.slug === slug);
      if (!gen) return 0;
      const { make, model } = MARQUE_MODEL[marque];
      return db.part.count({ where: partsWhere(make, model, gen) });
    },
    ["linkGenCount", marque, slug],
    { tags: [PARTS_TAG], revalidate: TTL },
  )();

const modelCount = (make: string, model: string) =>
  unstable_cache(
    async () =>
      db.part.count({ where: { ...visibilityWhere(), fitments: { some: { vehicle: { make, model } } } } }),
    ["linkModelCount", make, model],
    { tags: [PARTS_TAG], revalidate: TTL },
  )();

const KNOWN_MODELS = new Set<string>([
  ...CHEVY_MODELS.map((m) => `Chevrolet|${m}`),
  ...FORD_MODELS.map((m) => `Ford|${m}`),
]);

function marqueOf(make: string, model: string): Marque | null {
  for (const m of ["corvette", "mustang"] as const) {
    if (MARQUE_MODEL[m].make === make && MARQUE_MODEL[m].model === model) return m;
  }
  return null;
}

function genOf(marque: Marque, year: number): GenDef | null {
  return gensFor(marque).find((g) => year >= g.y0 && year <= g.y1) ?? null;
}

async function genHubItem(marque: Marque, gen: GenDef): Promise<LinkItem | null> {
  const n = await genCount(marque, gen.slug);
  return n >= MIN_HUB_PARTS ? { href: `/${marque}/${gen.slug}`, label: `${gen.label} parts`, detail: `${gen.years} · ${n} parts` } : null;
}

async function modelHubItem(make: string, model: string): Promise<LinkItem | null> {
  if (!KNOWN_MODELS.has(`${make}|${model}`)) return null;
  const n = await modelCount(make, model);
  return n >= MIN_HUB_PARTS ? { href: `/parts/${make.toLowerCase()}/${slugify(model)}`, label: `${make} ${model} parts`, detail: `${n} parts` } : null;
}

/* ---------- guides ---------- */

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Guides ranked by whole-word topic matches on title / tags (3) and excerpt (1); threshold 3. */
export async function getGuidesForTopics(
  topics: string[],
  opts: { limit?: number; excludeSlug?: string } = {},
): Promise<LinkItem[]> {
  const clean = [...new Set(topics.map((t) => t.trim().toLowerCase()).filter((t) => t.length >= 2))];
  if (!clean.length) return [];
  const posts = await unstable_cache(
    async () => (await listPublishedPosts()).map((p) => ({ slug: p.slug, title: p.title, excerpt: p.excerpt, tags: p.tags })),
    ["linkPosts"],
    { tags: [PARTS_TAG, "blog"], revalidate: TTL },
  )();
  const scored = posts
    .filter((p) => p.slug !== opts.excludeSlug)
    .map((p) => {
      const title = p.title.toLowerCase();
      const excerpt = (p.excerpt ?? "").toLowerCase();
      const tags = p.tags.map((t) => t.toLowerCase());
      let score = 0;
      for (const t of clean) {
        const re = new RegExp(`(^|[^a-z0-9])${esc(t)}s?([^a-z0-9]|$)`);
        if (tags.includes(t) || tags.some((g) => re.test(g))) score += 3;
        if (re.test(title)) score += 3;
        if (re.test(excerpt)) score += 1;
      }
      return { p, score };
    })
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, opts.limit ?? PART_LIMITS.guides).map(({ p }) => ({ href: `/blog/${p.slug}`, label: p.title }));
}

/* ---------- the part page mesh ---------- */

async function buildPartLinks(partId: string): Promise<LinkGroup[]> {
  const part = await db.part.findFirst({
    where: { id: partId, ...visibilityWhere() },
    select: {
      id: true,
      slug: true,
      categoryId: true,
      category: { select: { name: true, slug: true } },
      content: true,
      fitments: { select: { vehicle: { select: { make: true, model: true, year: true } } } },
    },
  });
  if (!part) return [];

  const vehicles = part.fitments.map((f) => f.vehicle);
  const content = readPartContent(part.content);
  const used = new Set<string>([part.id]);
  const groups: LinkGroup[] = [];

  // Fitment context: most common generation (Corvette / Mustang), else most common make+model.
  const genVotes = new Map<string, { marque: Marque; gen: GenDef; n: number }>();
  const modelVotes = new Map<string, { make: string; model: string; years: number[] }>();
  for (const v of vehicles) {
    const mq = marqueOf(v.make, v.model);
    const g = mq ? genOf(mq, v.year) : null;
    if (mq && g) {
      const e = genVotes.get(`${mq}:${g.slug}`) ?? { marque: mq, gen: g, n: 0 };
      e.n++;
      genVotes.set(`${mq}:${g.slug}`, e);
    }
    const k = `${v.make}|${v.model}`;
    const m = modelVotes.get(k) ?? { make: v.make, model: v.model, years: [] };
    m.years.push(v.year);
    modelVotes.set(k, m);
  }
  const topGens = [...genVotes.values()].sort((a, b) => b.n - a.n).slice(0, 2);
  const topModels = [...modelVotes.values()].sort((a, b) => b.years.length - a.years.length).slice(0, 2);
  const topGen = topGens[0] ?? null;
  const topModel = topModels[0] ?? null;

  const vehicleWhere: Prisma.PartWhereInput | null = topGen
    ? partsWhere(MARQUE_MODEL[topGen.marque].make, MARQUE_MODEL[topGen.marque].model, topGen.gen)
    : topModel
      ? {
          ...visibilityWhere(),
          fitments: {
            some: {
              vehicle: {
                make: topModel.make,
                model: topModel.model,
                year: { gte: Math.min(...topModel.years), lte: Math.max(...topModel.years) },
              },
            },
          },
        }
      : null;
  const contextLabel = topGen
    ? topGen.gen.label
    : topModel
      ? `${topModel.make} ${topModel.model}`
      : null;

  // (a) Same vehicle, other categories.
  if (vehicleWhere && contextLabel) {
    const rows = await db.part.findMany({
      where: { AND: [vehicleWhere, { id: { not: part.id } }, part.categoryId ? { NOT: { categoryId: part.categoryId } } : {}] },
      orderBy: ORDER,
      take: 30,
      select: LITE_SELECT,
    });
    const picked = diversify(rows, PART_LIMITS.vehicle);
    picked.forEach((p) => used.add(p.id));
    if (picked.length)
      groups.push({ key: "vehicle", heading: `More for your ${contextLabel}`, items: picked.map(toItem) });
  }

  // (b) Same category (prefer parts fitting the same vehicle, then any).
  if (part.categoryId && part.category) {
    const base: Prisma.PartWhereInput = { ...visibilityWhere(), categoryId: part.categoryId, id: { notIn: [...used] } };
    const fitting = vehicleWhere
      ? await db.part.findMany({ where: { AND: [base, vehicleWhere] }, orderBy: ORDER, take: PART_LIMITS.category, select: LITE_SELECT })
      : [];
    let rows = fitting;
    if (rows.length < PART_LIMITS.category) {
      const ids = [...used, ...rows.map((r) => r.id)];
      const fill = await db.part.findMany({
        where: { ...visibilityWhere(), categoryId: part.categoryId, id: { notIn: ids } },
        orderBy: ORDER,
        take: PART_LIMITS.category - rows.length,
        select: LITE_SELECT,
      });
      rows = [...rows, ...fill];
    }
    rows.forEach((p) => used.add(p.id));
    const catName = part.category.name;
    const cats = await getCategoriesWithCounts();
    const hasCategoryPage = cats.some((c) => c.slug === part.category!.slug);
    if (rows.length || hasCategoryPage) {
      groups.push({
        key: "category",
        heading: `Related ${catName.toLowerCase()} parts`,
        items: rows.map(toItem),
        ...(hasCategoryPage ? { more: { href: `/parts/${part.category.slug}`, label: `All ${catName} parts` } } : {}),
      });
    }
  }

  // (c) Complementary categories, constrained to the same vehicle context.
  const compSlugs = part.category ? COMPLEMENTARY[part.category.slug] : undefined;
  if (compSlugs?.length && vehicleWhere) {
    const rows = await db.part.findMany({
      where: { AND: [vehicleWhere, { category: { slug: { in: compSlugs } } }, { id: { notIn: [...used] } }] },
      orderBy: ORDER,
      take: 20,
      select: LITE_SELECT,
    });
    const picked = diversify(rows, PART_LIMITS.complementary);
    picked.forEach((p) => used.add(p.id));
    if (picked.length) {
      const names = await db.partCategory.findMany({
        where: { id: { in: [...new Set(picked.map((p) => p.categoryId).filter((x): x is string => !!x))] } },
        select: { name: true },
      });
      const label = names.map((n) => n.name).slice(0, 2);
      groups.push({
        key: "complementary",
        heading: label.length ? `Also consider: ${label.join(" & ")}` : "Also consider",
        items: picked.map(toItem),
      });
    }
  }

  // (d) Indexable hubs for this part's vehicles.
  const hubItems: LinkItem[] = [];
  for (const g of topGens) {
    const it = await genHubItem(g.marque, g.gen);
    if (it) hubItems.push(it);
  }
  for (const m of topModels) {
    const it = await modelHubItem(m.make, m.model);
    if (it && !hubItems.some((h) => h.href === it.href)) hubItems.push(it);
  }
  if (hubItems.length) groups.push({ key: "hubs", heading: "Shop by vehicle", items: hubItems.slice(0, PART_LIMITS.hubs) });

  // (f) Guides from linkTopics + category + generation / model.
  const topics = [
    ...(content?.linkTopics ?? []),
    ...(part.category ? [part.category.name] : []),
    ...topGens.flatMap((g) => [g.gen.code, g.gen.label]),
    ...topModels.map((m) => m.model),
  ];
  const guides = await getGuidesForTopics(topics);
  if (guides.length) groups.push({ key: "guides", heading: "Buying guides", items: guides });

  return groups;
}

/** Cached link groups for a part page. Empty array = render nothing. */
export async function getPartLinks(partId: string, partSlug: string): Promise<LinkGroup[]> {
  return unstable_cache(() => buildPartLinks(partId), ["partLinks", partId], {
    tags: [PARTS_TAG, `part:${partSlug}`, "blog"],
    revalidate: TTL,
  })();
}

/* ---------- reverse links (hubs, categories, guides -> parts) ---------- */

/** Popular parts: featured first, then newest, optionally scoped. */
export async function getPopularParts(
  scope: { categorySlug?: string; make?: string; model?: string; gen?: { marque: Marque; slug: string } },
  limit = 4,
): Promise<LinkItem[]> {
  return unstable_cache(
    async () => {
      const and: Prisma.PartWhereInput[] = [visibilityWhere()];
      if (scope.categorySlug) and.push({ category: { slug: scope.categorySlug } });
      if (scope.gen) {
        const gen = gensFor(scope.gen.marque).find((g) => g.slug === scope.gen!.slug);
        if (gen) and.push(partsWhere(MARQUE_MODEL[scope.gen.marque].make, MARQUE_MODEL[scope.gen.marque].model, gen));
      } else if (scope.make || scope.model) {
        and.push({
          fitments: {
            some: { vehicle: { ...(scope.make ? { make: scope.make } : {}), ...(scope.model ? { model: scope.model } : {}) } },
          },
        });
      }
      const rows = await db.part.findMany({ where: { AND: and }, orderBy: ORDER, take: limit * 3, select: LITE_SELECT });
      return diversify(rows, limit, 2).map(toItem);
    },
    ["popularParts", JSON.stringify(scope), String(limit)],
    { tags: [PARTS_TAG], revalidate: TTL },
  )();
}

/** Categories (with parts) that pair with `categorySlug`, for category-page cross links. */
export async function getRelatedCategoryLinks(categorySlug: string): Promise<LinkItem[]> {
  const wanted = COMPLEMENTARY[categorySlug] ?? [];
  if (!wanted.length) return [];
  const cats = await getCategoriesWithCounts();
  return wanted
    .map((s) => cats.find((c) => c.slug === s))
    .filter((c): c is NonNullable<typeof c> => !!c)
    .map((c) => ({ href: `/parts/${c.slug}`, label: `${c.name} parts`, detail: `${c.count} ${c.count === 1 ? "part" : "parts"}` }));
}

/** Indexable generation hubs for a marque (Corvette / Mustang), for model/marque pages. */
export async function getGenerationHubLinks(marque: Marque, limit = 8): Promise<LinkItem[]> {
  const items = await Promise.all(gensFor(marque).map((g) => genHubItem(marque, g)));
  return items.filter((i): i is LinkItem => !!i).slice(0, limit);
}

/** Top categories that hold parts. */
export async function getTopCategoryLinks(limit = 8): Promise<LinkItem[]> {
  const cats = await getCategoriesWithCounts();
  return [...cats]
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((c) => ({ href: `/parts/${c.slug}`, label: `${c.name} parts`, detail: `${c.count} ${c.count === 1 ? "part" : "parts"}` }));
}

/* ---------- guide / blog -> shop links ---------- */

export function detectEntities(text: string): {
  gens: { marque: Marque; gen: GenDef }[];
  models: { make: string; model: string }[];
  categories: string[];
} {
  const has = (term: string) => new RegExp(`(^|[^A-Za-z0-9])${esc(term)}([^A-Za-z0-9]|$)`, "i").test(text);
  const gens: { marque: Marque; gen: GenDef }[] = [];
  for (const marque of ["corvette", "mustang"] as const) {
    for (const g of gensFor(marque)) {
      const terms = marque === "corvette" ? [g.code, `${g.code} Corvette`] : g.code === "Gen 1" ? [g.label] : [g.code, g.label];
      if (terms.some(has)) gens.push({ marque, gen: g });
    }
  }
  const models: { make: string; model: string }[] = [];
  for (const m of CHEVY_MODELS) if (has(m)) models.push({ make: "Chevrolet", model: m });
  for (const m of FORD_MODELS) if (has(m)) models.push({ make: "Ford", model: m });
  const categories = [
    "exhaust", "brakes", "suspension", "cooling", "wheels", "performance",
  ].filter((c) => has(c));
  return { gens: gens.slice(0, 2), models: models.slice(0, 2), categories };
}

/** "Shop parts for this guide": hubs + a few parts matching what a guide is about. */
export async function getTopicShopLinks(text: string): Promise<{ hubs: LinkItem[]; parts: LinkItem[] }> {
  const e = detectEntities(text);
  const hubs: LinkItem[] = [];
  for (const g of e.gens) {
    const it = await genHubItem(g.marque, g.gen);
    if (it) hubs.push(it);
  }
  for (const m of e.models) {
    const it = await modelHubItem(m.make, m.model);
    if (it && !hubs.some((h) => h.href === it.href)) hubs.push(it);
  }
  const g0 = e.gens[0];
  const m0 = e.models[0];
  const parts =
    g0 || m0
      ? await getPopularParts(g0 ? { gen: { marque: g0.marque, slug: g0.gen.slug } } : { make: m0.make, model: m0.model }, 4)
      : [];
  return { hubs: hubs.slice(0, 3), parts };
}

/* ---------- discovery ---------- */

/**
 * IndexNow hook point. Call after a part becomes visible (created active, activated, or its
 * content is first published): `await announcePartUrls([part.slug])`. No-ops without INDEXNOW_KEY;
 * never throws.
 */
export async function announcePartUrls(slugs: string[]): Promise<void> {
  const urls = slugs.filter(Boolean).map((s) => `/parts/${s}`);
  if (urls.length) await pingIndexNow(urls);
}
