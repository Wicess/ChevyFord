import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { visibilityWhere, getCategoriesWithCounts } from "@/lib/catalog";
import { listGenerationSummaries, MIN_HUB_PARTS } from "@/lib/fitment-pages";
import { listPublicAuthors, listPublishedSlugs } from "@/lib/blog";
import {
  SITE_URL,
  CHEVY_MODELS,
  FORD_MODELS,
  MAKE_URL_SLUG,
} from "@/lib/constants";
import { slugify } from "@/lib/utils";

// Re-generated hourly so new (activated) parts and newly-qualifying hubs appear
// without a redeploy.
export const revalidate = 3600;

// lastModified is only emitted when we actually know it (a part's content/update time, a post's
// update time). A blanket "now" on every URL teaches Bing to ignore the field.
function url(path: string, lastModified?: Date): MetadataRoute.Sitemap[number] {
  return lastModified ? { url: `${SITE_URL}${path}`, lastModified } : { url: `${SITE_URL}${path}` };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    url("/"),
    url("/parts"),
    url("/corvette"),
    url("/mustang"),
    url("/guides"),
    url("/blog"),
    url("/parts/corvette"),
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

  // Author profiles — only authors with at least one live guide.
  for (const a of await listPublicAuthors()) entries.push(url(`/blog/author/${a.slug}`, a.updatedAt));

  // Category hubs that actually hold visible parts (empty categories are thin pages).
  for (const c of await getCategoriesWithCounts()) {
    entries.push(url(`/parts/${c.slug}`));
  }

  // Generation hubs — only those that clear the ≥3 fitting-parts gate (the same
  // threshold that makes the page indexable). Thin hubs stay out of the sitemap.
  for (const marque of ["corvette", "mustang"] as const) {
    const gens = await listGenerationSummaries(marque);
    for (const g of gens) {
      if (g.indexable) entries.push(url(`/${marque}/${g.slug}`));
    }
  }

  // Model hubs, same >= MIN_HUB_PARTS gate as generation hubs (no thin pages in the sitemap).
  const modelDefs: { make: string; slug: string; model: string }[] = [
    // Corvette is the marque page (/parts/corvette, listed above), not a model hub.
    ...CHEVY_MODELS.filter((m) => m !== "Corvette").map((m) => ({ make: "Chevrolet", slug: slugify(m), model: m })),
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
      if (count >= MIN_HUB_PARTS) {
        entries.push(url(`/parts/${MAKE_URL_SLUG[md.make] ?? md.make.toLowerCase()}/${md.slug}`));
      }
    }),
  );

  // Visible product pages (canonical flat URLs).
  const parts = await db.part.findMany({
    where: visibilityWhere(),
    select: { slug: true, updatedAt: true, contentAt: true },
    orderBy: { updatedAt: "desc" },
  });
  for (const p of parts) {
    const modified = p.contentAt && p.contentAt > p.updatedAt ? p.contentAt : p.updatedAt;
    entries.push(url(`/parts/${p.slug}`, modified));
  }

  return entries;
}
