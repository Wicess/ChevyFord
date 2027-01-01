import "server-only";
import { db } from "@/lib/db";
import { pushConfigured } from "@/lib/webpush";
import type { LinkCategory, LinkProduct } from "@/components/admin/link-target-picker";

/** What the announcement editor needs: the catalog for the deep-link picker,
 *  and whether a push can go out right now. One page load, no polling. */
export async function loadAnnouncementFormData() {
  const [parts, cats, subscribers] = await Promise.all([
    db.part.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        priceCents: true,
        images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
        category: { select: { name: true } },
      },
    }),
    db.partCategory.findMany({ orderBy: { name: "asc" }, select: { slug: true, name: true } }),
    db.pushSubscription.count({ where: { active: true } }),
  ]);
  const products: LinkProduct[] = parts.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.name,
    imageUrl: p.images[0]?.url ?? null,
    categoryName: p.category?.name ?? null,
    priceCents: p.priceCents > 0 ? p.priceCents : null,
  }));
  const categories: LinkCategory[] = cats;
  return { products, categories, subscribers, canPush: pushConfigured() };
}
