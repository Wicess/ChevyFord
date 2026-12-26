import "server-only";
import { db } from "@/lib/db";

/**
 * Public blog queries. Only published posts are ever returned to the storefront.
 * Posts store pre-rendered `contentHtml` (authored HTML now; TipTap → HTML in
 * the admin at step 20), so public pages ship no editor runtime. The internal
 * link mesh is layered on at render time (see `lib/internal-links.ts`).
 */
export type BlogCard = {
  slug: string;
  title: string;
  excerpt: string | null;
  heroImageUrl: string | null;
  heroImageAlt: string | null;
  publishedAt: Date | null;
  tags: string[];
};

export async function listPublishedPosts(): Promise<BlogCard[]> {
  return db.blogPost.findMany({
    where: { published: true },
    orderBy: { publishedAt: "desc" },
    select: {
      slug: true,
      title: true,
      excerpt: true,
      heroImageUrl: true,
      heroImageAlt: true,
      publishedAt: true,
      tags: true,
    },
  });
}

export async function getPublishedPost(slug: string) {
  return db.blogPost.findFirst({ where: { slug, published: true } });
}

export async function listPublishedSlugs(): Promise<{ slug: string; updatedAt: Date }[]> {
  return db.blogPost.findMany({
    where: { published: true },
    select: { slug: true, updatedAt: true },
    orderBy: { publishedAt: "desc" },
  });
}

/** Posts sharing at least one tag, for "related reading" cross-links. */
export async function getRelatedPosts(slug: string, tags: string[], limit = 3): Promise<BlogCard[]> {
  if (!tags.length) return [];
  return db.blogPost.findMany({
    where: { published: true, slug: { not: slug }, tags: { hasSome: tags } },
    orderBy: { publishedAt: "desc" },
    take: limit,
    select: {
      slug: true,
      title: true,
      excerpt: true,
      heroImageUrl: true,
      heroImageAlt: true,
      publishedAt: true,
      tags: true,
    },
  });
}
