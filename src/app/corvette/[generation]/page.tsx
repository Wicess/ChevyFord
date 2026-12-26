import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getGenerationHub, generationSlugs } from "@/lib/fitment-pages";
import { GenerationHubView } from "@/components/catalog/generation-hub";

type Params = { generation: string };

export function generateStaticParams() {
  return generationSlugs("corvette").map((generation) => ({ generation }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { generation } = await params;
  const hub = await getGenerationHub("corvette", generation);
  if (!hub) return {};
  const title = hub.content?.heading ?? `${hub.gen.label} Parts (${hub.gen.years})`;
  const description =
    hub.content?.intro ??
    `Shop ${hub.gen.label} parts (${hub.gen.years}) with verified fitment. Ships to all 50 states.`;
  return {
    title,
    description,
    alternates: { canonical: `/corvette/${hub.gen.slug}` },
    // Thin hubs (below the fitting-parts threshold) are kept out of the index.
    robots: hub.indexable ? undefined : { index: false, follow: true },
  };
}

export default async function CorvetteGenerationPage({ params }: { params: Promise<Params> }) {
  const { generation } = await params;
  const hub = await getGenerationHub("corvette", generation);
  if (!hub) notFound();
  return <GenerationHubView hub={hub} />;
}
