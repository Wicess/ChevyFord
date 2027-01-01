import "server-only";
import { db } from "@/lib/db";
import type { PartPickerItem } from "@/components/admin/blog/part-picker";

/** Everything the post editor needs besides the post itself: authors for the
 *  byline, the part catalog for "Parts in this guide", and existing tags. */
export async function loadPostFormData() {
  const [authors, parts, tagRows] = await Promise.all([
    db.blogAuthor.findMany({ orderBy: { name: "asc" }, select: { id: true, slug: true, name: true } }),
    db.part.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: {
        slug: true,
        name: true,
        priceCents: true,
        images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
        category: { select: { name: true } },
      },
    }),
    db.blogPost.findMany({ select: { tags: true } }),
  ]);
  const counts = new Map<string, number>();
  for (const r of tagRows) for (const t of r.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  const tagSuggestions = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  const partItems: PartPickerItem[] = parts.map((p) => ({
    id: p.slug,
    slug: p.slug,
    title: p.name,
    imageUrl: p.images[0]?.url ?? null,
    categoryName: p.category?.name ?? null,
    priceCents: p.priceCents > 0 ? p.priceCents : null,
  }));
  return { authors, parts: partItems, tagSuggestions };
}
