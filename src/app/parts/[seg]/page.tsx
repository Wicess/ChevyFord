import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  classifySegment,
  optsFromSearchParams,
  getPartBySlug,
  getRelatedParts,
} from "@/lib/catalog";
import { PART_CATEGORIES, PART_COLLECTIONS } from "@/lib/constants";
import { slugify } from "@/lib/utils";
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
    return {
      title: `${cls.make} Parts — Performance & Restoration`,
      description: `Road-tested ${cls.make} parts matched to your exact vehicle. Verified fitment, ships to all 50 states.`,
      alternates: { canonical: `/parts/${cls.makeSlug}` },
    };
  }
  if (cls.type === "category") {
    const name = categoryName(cls.slug) ?? cls.slug;
    return {
      title: `${name} — Chevrolet & Ford Parts`,
      description: `Shop ${name} for Chevrolet and Ford. Verified fitment by year, make and model. Ships to all 50 states.`,
      alternates: { canonical: `/parts/${cls.slug}` },
    };
  }
  // product
  const part = await getPartBySlug(seg);
  if (!part) return { title: "Part not found" };
  return {
    title: part.metaTitle ?? part.name,
    description: part.metaDescription ?? part.shortDescription ?? undefined,
    alternates: { canonical: `/parts/${part.slug}` },
    openGraph: part.images[0]
      ? { images: [{ url: part.images[0].url }], title: part.name }
      : { title: part.name },
  };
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
        heading={`${cls.make} Parts`}
        description={`Every ${cls.make} part in stock, matched to your exact vehicle. Filter by category, condition or price.`}
        crumbs={[{ label: "Home", href: "/" }, { label: "Parts", href: "/parts" }, { label: cls.make }]}
        opts={{ ...optsFromSearchParams(sp), make: cls.make }}
      />
    );
  }

  if (cls.type === "category") {
    const name = categoryName(cls.slug) ?? cls.slug;
    return (
      <CatalogBrowse
        eyebrow="Category"
        heading={name}
        description={`Shop ${name.toLowerCase()} for Chevrolet and Ford, with verified fitment by year, make and model.`}
        crumbs={[{ label: "Home", href: "/" }, { label: "Parts", href: "/parts" }, { label: name }]}
        opts={{ ...optsFromSearchParams(sp), categorySlug: cls.slug }}
        hideCategory
      />
    );
  }

  // product
  const part = await getPartBySlug(seg);
  if (!part) notFound();
  const related = await getRelatedParts(part.id, part.categoryId, 4);
  return <ProductDetail part={part} related={related} />;
}
