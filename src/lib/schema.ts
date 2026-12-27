import { SITE, SITE_URL, CONTACT_EMAIL } from "@/lib/constants";

/**
 * JSON-LD builders. Pure, client-safe data (no db import) so any server
 * component can drop the output into a <JsonLd> script. Everything here must
 * mirror what's actually on the page — no ratings without real reviews, no
 * availability we can't back, no fabricated fitment.
 *
 * `constants.ts` is the single origin source; nothing hardcodes the domain.
 */

function abs(path: string): string {
  return path.startsWith("http") ? path : `${SITE_URL}${path}`;
}

/** AutoPartsStore (an Organization subtype) — sitewide identity. */
export function organizationSchema() {
  return {
    "@type": "AutoPartsStore",
    "@id": `${SITE_URL}/#organization`,
    name: SITE.name,
    url: SITE_URL,
    logo: abs("/icons/icon-192.png"),
    image: abs("/icons/icon-192.png"),
    description: SITE.description,
    email: CONTACT_EMAIL,
    areaServed: { "@type": "Country", name: "United States" },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      email: CONTACT_EMAIL,
      areaServed: "US",
      availableLanguage: "English",
    },
  };
}

/** WebSite with a SearchAction pointing at the on-site search. */
export function websiteSchema() {
  return {
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE.name,
    url: SITE_URL,
    publisher: { "@id": `${SITE_URL}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

/** A breadcrumb step. `path` omitted → the current page (Google allows the
 *  last item to carry no `item` URL). */
export type BreadcrumbItem = { name: string; path?: string };

export function breadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      ...(it.path ? { item: abs(it.path) } : {}),
    })),
  };
}

const CONDITION_MAP: Record<string, string> = {
  NEW: "https://schema.org/NewCondition",
  REMANUFACTURED: "https://schema.org/RefurbishedCondition",
  // Honest default: our OEM/used stock is largely genuine used pulls — claiming
  // "used" on a new part is safer than the reverse.
  OEM: "https://schema.org/UsedCondition",
  USED: "https://schema.org/UsedCondition",
};

type ProductPart = {
  name: string;
  slug: string;
  mpn?: string | null;
  oemPartNumber?: string | null;
  gtin?: string | null;
  brand?: string | null;
  condition: string;
  priceCents: number;
  stock: number;
  shortDescription?: string | null;
  images: { url: string; alt?: string | null }[];
  fitments: { vehicle: { make: string; model: string; year: number } }[];
};

/** Product + Offer + fitment (isAccessoryOrSparePartFor → Car). */
export function productSchema(
  part: ProductPart,
  rating?: { average: number; count: number },
) {
  // Distinct "year make model" fitment targets (capped so the payload stays lean).
  const seen = new Set<string>();
  const fitsFor: { "@type": "Car"; name: string }[] = [];
  for (const f of part.fitments) {
    const name = `${f.vehicle.year} ${f.vehicle.make} ${f.vehicle.model}`;
    if (!seen.has(name)) {
      seen.add(name);
      fitsFor.push({ "@type": "Car", name });
    }
    if (fitsFor.length >= 50) break;
  }

  const schema: Record<string, unknown> = {
    "@type": "Product",
    "@id": `${SITE_URL}/parts/${part.slug}/#product`,
    name: part.name,
    url: abs(`/parts/${part.slug}`),
    image: part.images.map((i) => i.url),
    offers: {
      "@type": "Offer",
      price: (part.priceCents / 100).toFixed(2),
      priceCurrency: "USD",
      availability:
        part.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: CONDITION_MAP[part.condition] ?? "https://schema.org/UsedCondition",
      url: abs(`/parts/${part.slug}`),
      seller: { "@id": `${SITE_URL}/#organization` },
    },
  };
  if (part.shortDescription) schema.description = part.shortDescription;
  if (part.brand) schema.brand = { "@type": "Brand", name: part.brand };
  if (part.mpn) schema.mpn = part.mpn;
  if (part.oemPartNumber) schema.sku = part.oemPartNumber;
  if (part.gtin) schema.gtin = part.gtin;
  if (fitsFor.length) schema.isAccessoryOrSparePartFor = fitsFor;
  // Only emit a rating when real, owner-approved reviews exist — never fabricate.
  if (rating && rating.count > 0) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: rating.average.toFixed(1),
      reviewCount: rating.count,
      bestRating: "5",
      worstRating: "1",
    };
  }
  return schema;
}

type ArticleInput = {
  title: string;
  slug: string;
  description?: string | null;
  image?: string | null;
  datePublished?: Date | string | null;
  dateModified?: Date | string | null;
};

/** BlogPosting for a guide/article. Publisher = the store Organization. */
export function articleSchema(a: ArticleInput) {
  const iso = (d?: Date | string | null) =>
    d ? (typeof d === "string" ? d : d.toISOString()) : undefined;
  const schema: Record<string, unknown> = {
    "@type": "BlogPosting",
    "@id": `${SITE_URL}/blog/${a.slug}/#article`,
    headline: a.title,
    url: abs(`/blog/${a.slug}`),
    mainEntityOfPage: abs(`/blog/${a.slug}`),
    publisher: { "@id": `${SITE_URL}/#organization` },
    author: { "@type": "Organization", name: SITE.name, url: SITE_URL },
  };
  if (a.description) schema.description = a.description;
  if (a.image) schema.image = abs(a.image);
  if (iso(a.datePublished)) schema.datePublished = iso(a.datePublished);
  if (iso(a.dateModified ?? a.datePublished)) schema.dateModified = iso(a.dateModified ?? a.datePublished);
  return schema;
}

/** Wrap one or more node objects in a schema.org @graph document. */
export function graph(...nodes: object[]) {
  return { "@context": "https://schema.org", "@graph": nodes };
}
