import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { makeFromSlug, optsFromSearchParams } from "@/lib/catalog";
import { CHEVY_MODELS, FORD_MODELS, makeLabel } from "@/lib/constants";
import { slugify } from "@/lib/utils";
import { pageMeta } from "@/lib/seo";
import { RelatedLinks } from "@/components/links/related-links";
import { CatalogBrowse } from "@/components/catalog/catalog-browse";

type SP = Record<string, string | string[] | undefined>;
type Params = { seg: string; model: string };

/** "Corvette" rather than "Corvette Corvette" when the marque is the model. */
function fullName(make: string, model: string): string {
  return makeLabel(make) === model ? model : `${make} ${model}`;
}

/** Resolve the display model name from a make + model slug. */
function resolveModel(make: string, modelSlug: string): string | null {
  const models = make === "Chevrolet" ? CHEVY_MODELS : make === "Ford" ? FORD_MODELS : [];
  return models.find((m) => slugify(m) === modelSlug) ?? null;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { seg, model } = await params;
  const make = makeFromSlug(seg);
  const modelName = make ? resolveModel(make, model) : null;
  if (!make || !modelName) return { title: "Vehicle not found", robots: { index: false, follow: false } };
  return pageMeta({
    title: `${fullName(make, modelName)} Parts — Verified Fitment`,
    description: `Road-tested ${make} ${modelName} parts matched to your exact year. Performance, restoration and OEM replacement. Ships to all 50 states.`,
    path: `/parts/${seg}/${model}`,
  });
}

export default async function ModelHub({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<SP>;
}) {
  const { seg, model } = await params;
  const sp = await searchParams;
  const make = makeFromSlug(seg);
  const modelName = make ? resolveModel(make, model) : null;
  if (!make || !modelName) notFound();

  // Optional collection filter from ?collection= maps to a category slug.
  const collection = Array.isArray(sp.collection) ? sp.collection[0] : sp.collection;

  const marque = modelName === "Corvette" ? "corvette" : modelName === "Mustang" ? "mustang" : undefined;
  return (
    <>
    <CatalogBrowse
      eyebrow={fullName(make, modelName)}
      heading={`${fullName(make, modelName)} Parts`}
      description={`Every ${fullName(make, modelName)} part in stock, matched to your exact year. Verified fitment, ships to all 50 states.`}
      crumbs={[
        { label: "Home", href: "/" },
        { label: "Parts", href: "/parts" },
        { label: makeLabel(make), href: `/parts/${seg}` },
        { label: modelName },
      ]}
      opts={{
        ...optsFromSearchParams(sp),
        make,
        model: modelName,
        categorySlug: collection ? slugify(collection) : undefined,
      }}
    />
    <RelatedLinks marque={marque} guideTopics={[modelName]} />
    </>
  );
}
