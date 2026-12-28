import type { Metadata } from "next";
import { SITE, SITE_URL } from "@/lib/constants";

/**
 * One place that turns a page's facts into a complete, consistent Metadata
 * object: keyword-first title (the root layout adds `· <brand>` via its
 * template — so titles here must NOT repeat the brand), a self-referencing
 * canonical, and matching Open Graph + Twitter cards. `constants.ts` is the
 * single origin source, so nothing here hardcodes the domain.
 *
 * Use this on every indexable page. Utility pages that should stay out of the
 * index pass `noindex: true` (keeps a self-canonical but adds robots noindex).
 */
export type PageMetaInput = {
  /** Keyword-first, brandless — the layout template appends the brand. */
  title: string;
  description?: string;
  /** Canonical path (e.g. "/corvette/c8") or absolute URL. */
  path: string;
  /** OG/Twitter image: absolute URL or site-root path. Falls back to none. */
  image?: string | null;
  type?: "website" | "article";
  noindex?: boolean;
};

function absolute(pathOrUrl: string): string {
  return pathOrUrl.startsWith("http") ? pathOrUrl : `${SITE_URL}${pathOrUrl}`;
}

export function pageMeta(input: PageMetaInput): Metadata {
  const { title, description, path, image, type = "website", noindex } = input;
  const url = absolute(path);
  // Fall back to the branded default OG card so no page shares without an image
  // (callers pass their own; `image: null` is treated the same as unset).
  const img = absolute(image ?? "/brand/og-default.png");
  const images = [{ url: img }];

  return {
    title,
    description,
    alternates: { canonical: path },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type,
      url,
      title,
      description,
      siteName: SITE.name,
      ...(images ? { images } : {}),
    },
    twitter: {
      card: img ? "summary_large_image" : "summary",
      title,
      description,
      ...(img ? { images: [img] } : {}),
    },
  };
}

/**
 * Product SEO title following the plan's template — "[Product] for [Vehicle]
 * [Years]" — but conservatively: an owner-set metaTitle always wins, and we
 * only append the vehicle when the name doesn't already name that model, so we
 * never double up ("C8 Targa Top for Corvette Corvette"). Keyword-first, no
 * brand (the layout template adds it).
 */
export function productSeoTitle(part: {
  name: string;
  metaTitle?: string | null;
  fitments?: { vehicle: { make: string; model: string; year: number } }[];
}): string {
  if (part.metaTitle) return part.metaTitle;
  const fits = part.fitments ?? [];
  if (!fits.length) return part.name;

  // Most common fitting model + its year span.
  const byModel = new Map<string, { make: string; years: number[] }>();
  for (const f of fits) {
    const e = byModel.get(f.vehicle.model) ?? { make: f.vehicle.make, years: [] };
    e.years.push(f.vehicle.year);
    byModel.set(f.vehicle.model, e);
  }
  const [model, info] = [...byModel.entries()].sort(
    (a, b) => b[1].years.length - a[1].years.length,
  )[0];

  if (part.name.toLowerCase().includes(model.toLowerCase())) return part.name;

  const lo = Math.min(...info.years);
  const hi = Math.max(...info.years);
  const span = lo === hi ? `${lo}` : `${lo}–${hi}`;
  return `${part.name} for ${span} ${info.make} ${model}`;
}
