import { getPartLinks } from "@/lib/part-links";
import { LinkBlock } from "@/components/links/link-block";

/**
 * Contextual internal links from a part page: same-vehicle parts, same-category parts,
 * complementary categories, vehicle hubs and buying guides. See `lib/part-links.ts` for the rules.
 * Async server component; renders nothing when there is nothing worth linking.
 */
export async function PartInternalLinks({ partId, partSlug }: { partId: string; partSlug: string }) {
  const groups = await getPartLinks(partId, partSlug);
  if (!groups.length) return null;
  return (
    <nav aria-label="Related parts and guides" className="mt-10 space-y-6">
      {groups.map((g) => (
        <LinkBlock key={g.key} heading={g.heading} items={g.items} more={g.more} columns={g.key === "vehicle" || g.key === "category"} />
      ))}
    </nav>
  );
}
