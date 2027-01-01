import { SITE, SITE_URL, CONTACT_EMAIL, SHIPPING_RATES } from "@/lib/constants";
import type { PartContent } from "@/lib/part-content";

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
  sku?: string | null;
  mpn?: string | null;
  oemPartNumber?: string | null;
  gtin?: string | null;
  brand?: string | null;
  condition: string;
  priceCents: number;
  stock: number;
  shortDescription?: string | null;
  carbEo?: string | null;
  offRoadOnly?: boolean | null;
  category?: { name: string } | null;
  images: { url: string; alt?: string | null }[];
  fitments: { vehicle: { make: string; model: string; year: number } }[];
};

/** Approved reviews only (the caller passes `ReviewSummary`). */
type ProductReviews = {
  average: number;
  count: number;
  reviews?: { authorName: string; rating: number; title?: string | null; body?: string | null; createdAt: string }[];
};

type ProductExtras = {
  /** Researched page content (Part.content, already parsed). */
  content?: PartContent | null;
  /** Approved reviews: drives aggregateRating + review[]. */
  reviews?: ProductReviews;
};

/** Standing store policies, mirrored from /policies/shipping and /policies/returns. */
function shippingDetails() {
  return {
    "@type": "OfferShippingDetails",
    shippingRate: {
      "@type": "MonetaryAmount",
      value: (SHIPPING_RATES.standard_cents / 100).toFixed(2),
      currency: "USD",
    },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 2, unitCode: "DAY" },
      transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 7, unitCode: "DAY" },
    },
  };
}

function returnPolicy() {
  return {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "US",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: 30,
    returnMethod: "https://schema.org/ReturnByMail",
    // Original shipping is non-refundable unless the return is our error (policy page).
    returnFees: "https://schema.org/ReturnShippingFees",
    merchantReturnLink: abs("/policies/returns"),
  };
}

/** Plain-text answer for FAQ markup (the visible answer is plain text already). */
export type FaqItem = { question: string; answer: string };

/** FAQPage. Emit only for FAQs that are visibly rendered on the same page. */
export function faqPageSchema(faqs: FaqItem[], opts?: { id?: string; about?: string }) {
  const items = faqs.filter((f) => f.question.trim() && f.answer.trim());
  if (!items.length) return null;
  return {
    "@type": "FAQPage",
    ...(opts?.id ? { "@id": opts.id } : {}),
    ...(opts?.about ? { about: { "@id": opts.about } } : {}),
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
}

/**
 * Product + Offer (+ shipping, returns) + fitment (isAccessoryOrSparePartFor → Car).
 *
 * Backward compatible: `productSchema(part, {average,count})` still works. The third
 * argument carries researched content and the approved reviews list.
 */
export function productSchema(
  part: ProductPart,
  rating?: { average: number; count: number },
  extras: ProductExtras = {},
) {
  const content = extras.content ?? null;
  const reviews = extras.reviews ?? (rating ? { ...rating } : undefined);
  const url = abs(`/parts/${part.slug}`);

  // Distinct "year make model" fitment targets (capped so the payload stays lean).
  const seen = new Set<string>();
  const fitsFor: Record<string, unknown>[] = [];
  for (const f of part.fitments) {
    const { make, model, year } = f.vehicle;
    const name = `${year} ${make} ${model}`;
    if (seen.has(name)) continue;
    seen.add(name);
    fitsFor.push({
      "@type": "Car",
      name,
      brand: { "@type": "Brand", name: make },
      model,
      vehicleModelDate: String(year),
    });
    if (fitsFor.length >= 50) break;
  }

  const mpn = part.mpn || part.oemPartNumber || null;

  // additionalProperty: only facts that are on the page (key facts, part numbers, compliance flags).
  const props: { "@type": "PropertyValue"; name: string; value: string }[] = [];
  const addProp = (name: string, value?: string | null) => {
    if (value && !props.some((p) => p.name.toLowerCase() === name.toLowerCase()))
      props.push({ "@type": "PropertyValue", name, value });
  };
  for (const k of content?.keyFacts ?? []) addProp(k.label, k.value);
  if (part.oemPartNumber) addProp("OEM part number", part.oemPartNumber);
  if (part.offRoadOnly) addProp("Intended use", "Off-road use only");
  if (part.carbEo) addProp("CARB Executive Order", part.carbEo);

  const offer: Record<string, unknown> = {
    "@type": "Offer",
    price: (part.priceCents / 100).toFixed(2),
    priceCurrency: "USD",
    // Prices come from the live catalogue (5-minute cache); this window rolls forward on every render.
    priceValidUntil: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
    availability: part.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    itemCondition: CONDITION_MAP[part.condition] ?? "https://schema.org/UsedCondition",
    url,
    seller: { "@id": `${SITE_URL}/#organization` },
    shippingDetails: shippingDetails(),
    hasMerchantReturnPolicy: returnPolicy(),
  };

  const schema: Record<string, unknown> = {
    "@type": "Product",
    "@id": `${SITE_URL}/parts/${part.slug}/#product`,
    name: part.name,
    url,
    image: part.images.map((i) => abs(i.url)),
    offers: offer,
  };
  const description = content?.summary ?? part.shortDescription;
  if (description) schema.description = description;
  if (part.brand) schema.brand = { "@type": "Brand", name: part.brand };
  if (mpn) schema.mpn = mpn;
  if (part.sku) schema.sku = part.sku;
  if (part.gtin) schema.gtin = part.gtin;
  if (part.category?.name) schema.category = part.category.name;
  if (props.length) schema.additionalProperty = props.slice(0, 20);
  if (fitsFor.length) schema.isAccessoryOrSparePartFor = fitsFor;
  // Only emit a rating when real, owner-approved reviews exist — never fabricate.
  if (reviews && reviews.count > 0) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: reviews.average.toFixed(1),
      reviewCount: reviews.count,
      bestRating: "5",
      worstRating: "1",
    };
    const list = (reviews.reviews ?? []).slice(0, 5).filter((r) => r.rating >= 1 && r.rating <= 5);
    if (list.length) {
      schema.review = list.map((r) => ({
        "@type": "Review",
        author: { "@type": "Person", name: r.authorName },
        datePublished: r.createdAt.slice(0, 10),
        reviewRating: { "@type": "Rating", ratingValue: String(r.rating), bestRating: "5", worstRating: "1" },
        ...(r.title ? { name: r.title } : {}),
        ...(r.body ? { reviewBody: r.body } : {}),
      }));
    }
  }
  return schema;
}

/**
 * One-call JSON-LD for a part page: Product (+ FAQPage when the content has FAQs that
 * the page renders) + BreadcrumbList. `product-detail.tsx` should call:
 *   <JsonLd data={partJsonLd(part, readPartContent(part.content), reviews)} />
 */
export function partJsonLd(
  part: ProductPart & { category?: { name: string; slug: string } | null },
  content: PartContent | null,
  reviews?: ProductReviews,
) {
  const product = productSchema(part, undefined, { content, reviews });
  const faq = content ? faqPageSchema(content.faqs, { id: `${SITE_URL}/parts/${part.slug}/#faq`, about: `${SITE_URL}/parts/${part.slug}/#product` }) : null;
  const crumbs: BreadcrumbItem[] = [
    { name: "Home", path: "/" },
    { name: "Parts", path: "/parts" },
    ...(part.category?.slug ? [{ name: part.category.name, path: `/parts/${part.category.slug}` }] : []),
    { name: part.name, path: `/parts/${part.slug}` },
  ];
  return graph(product, ...(faq ? [faq] : []), breadcrumbSchema(crumbs));
}

type ArticleInput = {
  title: string;
  slug: string;
  description?: string | null;
  image?: string | null;
  datePublished?: Date | string | null;
  dateModified?: Date | string | null;
  /** Named byline. Without one the store Organization is the author. */
  author?: { name: string; slug: string; role?: string | null; image?: string | null; sameAs?: string[] } | null;
  wordCount?: number | null;
};

/** Person node for a blog author (linked from BlogPosting.author). */
export function personSchema(a: NonNullable<ArticleInput["author"]>) {
  return {
    "@type": "Person",
    "@id": `${SITE_URL}/blog/author/${a.slug}/#person`,
    name: a.name,
    url: abs(`/blog/author/${a.slug}`),
    ...(a.role ? { jobTitle: a.role } : {}),
    ...(a.image ? { image: abs(a.image) } : {}),
    ...(a.sameAs?.length ? { sameAs: a.sameAs } : {}),
    worksFor: { "@id": `${SITE_URL}/#organization` },
  };
}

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
    author: a.author
      ? { "@id": `${SITE_URL}/blog/author/${a.author.slug}/#person` }
      : { "@type": "Organization", name: SITE.name, url: SITE_URL },
  };
  if (a.description) schema.description = a.description;
  if (a.wordCount) schema.wordCount = a.wordCount;
  if (a.image) schema.image = abs(a.image);
  if (iso(a.datePublished)) schema.datePublished = iso(a.datePublished);
  if (iso(a.dateModified ?? a.datePublished)) schema.dateModified = iso(a.dateModified ?? a.datePublished);
  return schema;
}

/** Wrap one or more node objects in a schema.org @graph document. */
export function graph(...nodes: object[]) {
  return { "@context": "https://schema.org", "@graph": nodes };
}
