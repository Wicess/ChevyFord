import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  classifySegment,
  optsFromSearchParams,
  getPartBySlug,
  getRelatedParts,
  getCategoriesWithCounts,
  getCategoryBySlug,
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

/**
 * A category page's data: the admin-edited row (Admin → Categories) when one
 * exists, else the built-in name. Also resolves categories that were created in
 * the admin and so aren't in the built-in list. Null → not a category.
 */
async function resolveCategory(slug: string, known: boolean) {
  const row = await getCategoryBySlug(slug.toLowerCase());
  if (!row && !known) return null;
  const name = row?.name ?? categoryName(slug) ?? slug;
  return {
    slug: row?.slug ?? slug,
    name,
    description:
      row?.description ?? `Shop ${name.toLowerCase()} for Corvette and Ford, with verified fitment by year, make and model.`,
    metaTitle: row?.metaTitle ?? `${name} — Corvette & Ford Parts`,
    metaDescription:
      row?.metaDescription ?? `Shop ${name} for Corvette and Ford. Verified fitment by year, make and model. Ships to all 50 states.`,
    image: row?.heroImageUrl ?? null,
  };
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
    const cat = await resolveCategory(cls.slug, true);
    return pageMeta({ title: cat!.metaTitle, description: cat!.metaDescription, path: `/parts/${cat!.slug}`, image: cat!.image });
  }
  // product
  const part = await getPartBySlug(seg);
  if (!part) {
    // A category created in the admin (not in the built-in list).
    const cat = await resolveCategory(seg, false);
    if (cat) return pageMeta({ title: cat.metaTitle, description: cat.metaDescription, path: `/parts/${cat.slug}`, image: cat.image });
    return { title: "Part not found", robots: { index: false, follow: false } };
  }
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

  if (cls.type === "category") return <CategoryPage slug={cls.slug} known sp={sp} />;

  // product
  const part = await getPartBySlug(seg);
  // Not a part → maybe a category created in the admin.
  if (!part) return <CategoryPage slug={seg} known={false} sp={sp} />;
  const models = [...new Set(part.fitments.map((f) => f.vehicle.model))];
  const [related, reviews, guides] = await Promise.all([
    getRelatedParts(part.id, part.categoryId, 4),
    getPartReviews(part.id),
    getGuidesForPart({ categorySlug: part.category?.slug, models }, 3),
  ]);
  return <ProductDetail part={part} related={related} reviews={reviews} guides={guides} />;
}

async function CategoryPage({ slug, known, sp }: { slug: string; known: boolean; sp: SP }) {
  const cat = await resolveCategory(slug, known);
  if (!cat) notFound();
  // Only categories/collections that actually hold in-stock parts get a page —
  // an empty hub (e.g. Restoration with 0 products) 404s instead of showing a
  // thin "no parts" page that hurts crawl budget and confuses shoppers.
  const live = await getCategoriesWithCounts();
  if (!live.some((c) => c.slug === cat.slug)) notFound();
  return (
    <>
      <CatalogBrowse
        eyebrow="Category"
        heading={cat.name}
        description={cat.description}
        crumbs={[{ label: "Home", href: "/" }, { label: "Parts", href: "/parts" }, { label: cat.name }]}
        opts={{ ...optsFromSearchParams(sp), categorySlug: cat.slug }}
        hideCategory
      />
      <RelatedLinks categorySlug={cat.slug} categoryName={cat.name} guideTopics={[cat.name]} />
    </>
  );
}
