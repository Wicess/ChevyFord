import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { visibilityWhere } from "@/lib/catalog";
import { listGenerationSummaries } from "@/lib/fitment-pages";
import { listPublishedSlugs } from "@/lib/blog";
import {
  SITE_URL,
  PART_CATEGORIES,
  PART_COLLECTIONS,
  CHEVY_MODELS,
  FORD_MODELS,
} from "@/lib/constants";
import { slugify } from "@/lib/utils";

// Re-generated hourly so new (activated) parts and newly-qualifying hubs appear
// without a redeploy.
export const revalidate = 3600;

function url(path: string, lastModified?: Date): MetadataRoute.Sitemap[number] {
  return { url: `${SITE_URL}${path}`, lastModified: lastModified ?? new Date() };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    url("/"),
    url("/parts"),
    url("/corvette"),
    url("/mustang"),
    url("/fitment"),
    url("/guides"),
    url("/blog"),
    url("/parts/chevrolet"),
    url("/parts/ford"),
    url("/about"),
    url("/contact"),
    url("/policies/shipping"),
    url("/policies/returns"),
    url("/policies/privacy"),
    url("/policies/terms"),
  ];

  // Published guides.
  const posts = await listPublishedSlugs();
  for (const p of posts) entries.push(url(`/blog/${p.slug}`, p.updatedAt));

  // Category + collection hubs.
  for (const name of [...PART_CATEGORIES, ...PART_COLLECTIONS]) {
    entries.push(url(`/parts/${slugify(name)}`));
  }

  // Generation hubs — only those that clear the ≥3 fitting-parts gate (the same
  // threshold that makes the page indexable). Thin hubs stay out of the sitemap.
  for (const marque of ["corvette", "mustang"] as const) {
    const gens = await listGenerationSummaries(marque);
    for (const g of gens) {
      if (g.indexable) entries.push(url(`/${marque}/${g.slug}`));
    }
  }

  // Model hubs that actually have visible parts.
  const modelDefs: { make: string; slug: string; model: string }[] = [
    ...CHEVY_MODELS.map((m) => ({ make: "Chevrolet", slug: slugify(m), model: m })),
    ...FORD_MODELS.map((m) => ({ make: "Ford", slug: slugify(m), model: m })),
  ];
  await Promise.all(
    modelDefs.map(async (md) => {
      const count = await db.part.count({
        where: {
          ...visibilityWhere(),
          fitments: { some: { vehicle: { make: md.make, model: md.model } } },
        },
      });
      if (count > 0) {
        entries.push(url(`/parts/${md.make.toLowerCase()}/${md.slug}`));
      }
    }),
  );

  // Visible product pages (canonical flat URLs).
  const parts = await db.part.findMany({
    where: visibilityWhere(),
    select: { slug: true, updatedAt: true },
    orderBy: { updatedAt: "desc" },
  });
  for (const p of parts) entries.push(url(`/parts/${p.slug}`, p.updatedAt));

  return entries;
}
