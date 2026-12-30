import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getGenerationHub, generationSlugs } from "@/lib/fitment-pages";
import { GenerationHubView } from "@/components/catalog/generation-hub";
import { pageMeta } from "@/lib/seo";
import { RelatedLinks } from "@/components/links/related-links";

type Params = { generation: string };

export function generateStaticParams() {
  return generationSlugs("corvette").map((generation) => ({ generation }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { generation } = await params;
  const hub = await getGenerationHub("corvette", generation);
  if (!hub) return {};
  return pageMeta({
    title: hub.content?.heading ?? `${hub.gen.label} Parts (${hub.gen.years})`,
    description:
      hub.content?.intro ??
      `Shop ${hub.gen.label} parts (${hub.gen.years}) with verified fitment. Ships to all 50 states.`,
    path: `/corvette/${hub.gen.slug}`,
    image: hub.parts[0]?.image?.url ?? null,
    // Thin hubs (below the fitting-parts threshold) are kept out of the index.
    noindex: !hub.indexable,
  });
}

export default async function CorvetteGenerationPage({ params }: { params: Promise<Params> }) {
  const { generation } = await params;
  const hub = await getGenerationHub("corvette", generation);
  if (!hub) notFound();
  return (
    <>
      <GenerationHubView hub={hub} />
      <RelatedLinks guideTopics={[hub.gen.code, hub.gen.label, hub.model]} />
    </>
  );
}
