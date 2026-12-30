import {
  getGuidesForTopics,
  getPopularParts,
  getRelatedCategoryLinks,
  getGenerationHubLinks,
  getTopCategoryLinks,
  getTopicShopLinks,
} from "@/lib/part-links";
import type { Marque } from "@/lib/fitment-pages";
import { LinkBlock } from "@/components/links/link-block";

/**
 * Reverse links onto hubs, category pages and the guides index: compact, capped, and each block
 * renders nothing when empty. Compose by props; all data is cached with the catalogue.
 */
export async function RelatedLinks({
  guideTopics,
  categorySlug,
  categoryName,
  marque,
  popular,
  topCategories,
  bare,
}: {
  guideTopics?: string[];
  /** Category page: pairs with complementary categories + popular parts. */
  categorySlug?: string;
  categoryName?: string;
  /** Model page for Corvette / Mustang: list indexable generation hubs. */
  marque?: Marque;
  /** Popular parts for a scope (make / model / category / generation). */
  popular?: { heading: string; scope: Parameters<typeof getPopularParts>[0] };
  topCategories?: boolean;
  /** Skip the outer container (when already inside one). */
  bare?: boolean;
}) {
  const [guides, related, gens, pop, cats] = await Promise.all([
    guideTopics?.length ? getGuidesForTopics(guideTopics) : [],
    categorySlug ? getRelatedCategoryLinks(categorySlug) : [],
    marque ? getGenerationHubLinks(marque) : [],
    popular ? getPopularParts(popular.scope, 4) : [],
    topCategories ? getTopCategoryLinks(8) : [],
  ]);
  if (!guides.length && !related.length && !gens.length && !pop.length && !cats.length) return null;
  return (
    <div className={bare ? undefined : "container pb-12"}>
      <div className="max-w-3xl space-y-6">
        {pop.length > 0 && popular && <LinkBlock heading={popular.heading} items={pop} columns />}
        {related.length > 0 && (
          <LinkBlock heading={categoryName ? `Pairs with ${categoryName.toLowerCase()}` : "Related categories"} items={related} columns />
        )}
        {gens.length > 0 && <LinkBlock heading="Shop by generation" items={gens} columns />}
        {cats.length > 0 && <LinkBlock heading="Shop by category" items={cats} columns />}
        {guides.length > 0 && <LinkBlock heading="Buying guides" items={guides} />}
      </div>
    </div>
  );
}

/** "Shop parts for this guide": hubs + popular parts detected from the guide's own text. */
export async function GuideShopLinks({ text }: { text: string }) {
  const { hubs, parts } = await getTopicShopLinks(text);
  if (!hubs.length && !parts.length) return null;
  return (
    <aside className="mt-12 space-y-6" aria-label="Shop parts mentioned in this guide">
      {hubs.length > 0 && <LinkBlock heading="Shop parts by vehicle" items={hubs} />}
      {parts.length > 0 && <LinkBlock heading="Popular parts for this guide" items={parts} />}
    </aside>
  );
}
