import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { PARTS_TAG, visibilityWhere, getCategoriesWithCounts } from "@/lib/catalog";
import { getGenerationHubLinks, type LinkItem } from "@/lib/part-links";
import { CHEVY_MODELS, FORD_MODELS } from "@/lib/constants";
import { slugify } from "@/lib/utils";
import type { NavItem, NavGroup, NavLink } from "@/lib/nav";

const NAV_TTL = 300;

/**
 * Distinct models of a make that actually have at least one visible part fitted
 * — so the nav never links a customer to a dead "no parts" model page.
 */
async function modelsWithParts(make: string): Promise<Set<string>> {
  const rows = await db.vehicle.findMany({
    where: { make, fitments: { some: { part: visibilityWhere() } } },
    select: { model: true },
    distinct: ["model"],
  });
  return new Set(rows.map((r) => r.model));
}

/** Generation hub items → nav links: drop the trailing " parts", keep the year range as the note. */
function genLinks(items: LinkItem[]): NavLink[] {
  return items.map((it) => ({
    label: it.label.replace(/\s+parts$/i, ""),
    href: it.href,
    note: it.detail?.split("·")[0]?.trim(),
  }));
}

/**
 * The storefront's primary nav, built live from the catalog.
 *
 * IA (simplified per client): the two marques Chevrolet and Ford each own
 * everything that belongs to them — Corvette lives UNDER Chevrolet, Mustang
 * lives UNDER Ford — because to a shopper "Corvette" is a Chevy and "Mustang"
 * is a Ford; splitting them into four top-level items was confusing. Each marque
 * menu shows its generation hubs plus its in-stock models. Cross-cutting
 * collections (Performance / Restoration / Accessories) appear only when they
 * actually hold parts, so an empty "Restoration" never shows. Cached + tagged so
 * it costs one set of queries, busted on catalog edits via revalidateTag.
 */
export async function buildPrimaryNav(): Promise<NavItem[]> {
  return unstable_cache(
    async () => {
      const [corvetteGens, mustangGens, chevyModels, fordModels, cats] = await Promise.all([
        getGenerationHubLinks("corvette", 10),
        getGenerationHubLinks("mustang", 10),
        modelsWithParts("Chevrolet"),
        modelsWithParts("Ford"),
        getCategoriesWithCounts(),
      ]);

      const catSlugs = new Set(cats.map((c) => c.slug));
      // Corvette is the marque itself (/parts/corvette), so it is not repeated as a model link.
      const chevyModelLinks: NavLink[] = CHEVY_MODELS.filter((m) => m !== "Corvette" && chevyModels.has(m)).map((m) => ({
        label: m,
        href: `/parts/corvette/${slugify(m)}`,
      }));
      const fordModelLinks: NavLink[] = FORD_MODELS.filter((m) => fordModels.has(m)).map((m) => ({
        label: m,
        href: `/parts/ford/${slugify(m)}`,
      }));

      const nav: NavItem[] = [];

      // Chevrolet — Corvette generations + Chevy models, all under one roof.
      const chevyGroups: NavGroup[] = [];
      if (corvetteGens.length) chevyGroups.push({ heading: "Corvette by Generation", links: genLinks(corvetteGens) });
      if (chevyModelLinks.length) chevyGroups.push({ heading: "More Chevrolet", links: chevyModelLinks });
      nav.push({ label: "Corvette", href: "/parts/corvette", groups: chevyGroups.length ? chevyGroups : undefined });

      // Ford — Mustang generations + Ford models.
      const fordGroups: NavGroup[] = [];
      if (mustangGens.length) fordGroups.push({ heading: "Mustang by Generation", links: genLinks(mustangGens) });
      if (fordModelLinks.length) fordGroups.push({ heading: "Ford Models", links: fordModelLinks });
      nav.push({ label: "Ford", href: "/parts/ford", groups: fordGroups.length ? fordGroups : undefined });

      // Cross-cutting collections — only when they hold in-stock parts.
      for (const c of ["Performance", "Restoration", "Accessories"] as const) {
        if (catSlugs.has(slugify(c))) nav.push({ label: c, href: `/parts/${slugify(c)}` });
      }

      nav.push({ label: "Blog", href: "/blog" });
      nav.push({ label: "Contact", href: "/contact" });
      return nav;
    },
    ["primary-nav-v2"],
    { tags: [PARTS_TAG], revalidate: NAV_TTL },
  )();
}
