import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  classifySegment,
  optsFromSearchParams,
  getPartBySlug,
  getRelatedParts,
  getCategoriesWithCounts,
} from "@/lib/catalog";
import { PART_CATEGORIES, PART_COLLECTIONS, makeLabel } from "@/lib/constants";
import { slugify } from "@/lib/utils";
import { pageMeta, productSeoTitle } from "@/lib/seo";
import { getPartReviews } from "@/lib/reviews";
import { getGuidesForPart } from "@/lib/blog";
import { readPartContent } from "@/lib/part-content";
import { RelatedLinks } from "@/components/links/related-links";
import { CatalogBrowse } from "@/components/catalog/catalog-browse";
import { ProductDetail } from "@/components/catalog/product-detail";

type SP = Record<string, string | string[] | undefined>;
type Params = { seg: string };

function categoryName(slug: string): string | null {
  const all = [...PART_CATEGORIES, ...PART_COLLECTIONS];
  return all.find((c) => slugify(c) === slug) ?? null;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { seg } = await params;
  const cls = classifySegment(seg);

  if (cls.type === "make") {
    return pageMeta({
      title: `${makeLabel(cls.make)} Parts — Performance & Restoration`,
      description: `Road-tested ${makeLabel(cls.make)} parts matched to your exact vehicle. Verified fitment, ships to all 50 states.`,
      path: `/parts/${cls.makeSlug}`,
    });
  }
  if (cls.type === "category") {
    const name = categoryName(cls.slug) ?? cls.slug;
    return pageMeta({
      title: `${name} — Corvette & Ford Parts`,
      description: `Shop ${name} for Corvette and Ford. Verified fitment by year, make and model. Ships to all 50 states.`,
      path: `/parts/${cls.slug}`,
    });
  }
  // product
  const part = await getPartBySlug(seg);
  if (!part) return { title: "Part not found", robots: { index: false, follow: false } };
  // Researched content wins, then the owner's own meta fields, then generated/short text.
  const content = readPartContent(part.content);
  return pageMeta({
    title: content?.seo.metaTitle ?? productSeoTitle(part),
    description:
      content?.seo.metaDescription ?? part.metaDescription ?? part.shortDescription ?? content?.summary ?? undefined,
    path: `/parts/${part.slug}`,
    image: part.images[0]?.url ?? null,
    type: "website",
  });
}

export default async function SegPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<SP>;
}) {
  const { seg } = await params;
  const sp = await searchParams;
  const cls = classifySegment(seg);

  if (cls.type === "make") {
    return (
      <CatalogBrowse
        eyebrow="Shop by Make"
        heading={`${makeLabel(cls.make)} Parts`}
        description={`Every ${makeLabel(cls.make)} part in stock, matched to your exact vehicle. Filter by category, condition or price.`}
        crumbs={[{ label: "Home", href: "/" }, { label: "Parts", href: "/parts" }, { label: makeLabel(cls.make) }]}
        opts={{ ...optsFromSearchParams(sp), make: cls.make }}
      />
    );
  }

  if (cls.type === "category") {
    // Only categories/collections that actually hold in-stock parts get a page —
    // an empty hub (e.g. Restoration with 0 products) 404s instead of showing a
    // thin "no parts" page that hurts crawl budget and confuses shoppers.
    const live = await getCategoriesWithCounts();
    if (!live.some((c) => c.slug === cls.slug)) notFound();
    const name = categoryName(cls.slug) ?? cls.slug;
    return (
      <>
        <CatalogBrowse
          eyebrow="Category"
          heading={name}
          description={`Shop ${name.toLowerCase()} for Corvette and Ford, with verified fitment by year, make and model.`}
          crumbs={[{ label: "Home", href: "/" }, { label: "Parts", href: "/parts" }, { label: name }]}
          opts={{ ...optsFromSearchParams(sp), categorySlug: cls.slug }}
          hideCategory
        />
        <RelatedLinks categorySlug={cls.slug} categoryName={name} guideTopics={[name]} />
      </>
    );
  }

  // product
  const part = await getPartBySlug(seg);
  if (!part) notFound();
  const models = [...new Set(part.fitments.map((f) => f.vehicle.model))];
  const [related, reviews, guides] = await Promise.all([
    getRelatedParts(part.id, part.categoryId, 4),
    getPartReviews(part.id),
    getGuidesForPart({ categorySlug: part.category?.slug, models }, 3),
  ]);
  return <ProductDetail part={part} related={related} reviews={reviews} guides={guides} />;
}
