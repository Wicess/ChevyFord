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
  isFeatured?: boolean;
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
      isFeatured: true,
    },
  });
}

export async function getPublishedPost(slug: string) {
  return db.blogPost.findFirst({
    where: { slug, published: true },
    include: {
      author: {
        select: {
          slug: true,
          name: true,
          role: true,
          bio: true,
          avatarUrl: true,
          twitter: true,
          instagram: true,
          linkedin: true,
          website: true,
        },
      },
    },
  });
}

/** Author profile + their published guides (public /blog/author/[slug]). */
export async function getAuthorWithPosts(slug: string) {
  return db.blogAuthor.findUnique({
    where: { slug },
    include: {
      posts: {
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
      },
    },
  });
}

/** Authors with at least one live guide (for the sitemap). */
export async function listPublicAuthors(): Promise<{ slug: string; updatedAt: Date }[]> {
  return db.blogAuthor.findMany({
    where: { posts: { some: { published: true } } },
    select: { slug: true, updatedAt: true },
  });
}

/** Profile links for an author, as absolute URLs (schema sameAs + byline). */
export function authorProfiles(a: {
  twitter?: string | null;
  instagram?: string | null;
  linkedin?: string | null;
  website?: string | null;
}): { label: string; url: string }[] {
  const handle = (s: string) => s.replace(/^@/, "").trim();
  const out: { label: string; url: string }[] = [];
  if (a.website) out.push({ label: "Website", url: a.website });
  if (a.instagram) out.push({ label: "Instagram", url: `https://instagram.com/${handle(a.instagram)}` });
  if (a.twitter) out.push({ label: "X", url: `https://x.com/${handle(a.twitter)}` });
  if (a.linkedin) {
    const l = a.linkedin.trim();
    out.push({ label: "LinkedIn", url: /^https?:\/\//.test(l) ? l : `https://${l.replace(/^\/+/, "")}` });
  }
  return out;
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

const BLOG_CARD_SELECT = {
  slug: true,
  title: true,
  excerpt: true,
  heroImageUrl: true,
  heroImageAlt: true,
  publishedAt: true,
  tags: true,
} as const;

/** Product-category slug → the blog tag(s) its guides are filed under. */
const CATEGORY_SLUG_TO_BLOG_TAG: Record<string, string[]> = {
  brakes: ["brakes"],
  "suspension-steering": ["suspension"],
  exhaust: ["exhaust"],
  interior: ["interior"],
  electrical: ["electrical"],
  cooling: ["cooling"],
  "wheels-tires": ["wheels-tires"],
  performance: ["performance"],
  engine: ["performance", "engine"],
  "transmission-drivetrain": ["performance"],
  hoods: ["body-exterior"],
  "roofs-tops": ["body-exterior"],
  "fenders-body-panels": ["body-exterior"],
  "bumpers-aero": ["body-exterior"],
};

/**
 * Guides relevant to a product — the product→blog half of the internal-link
 * mesh. Matches on the part's category and the vehicles it fits. Returns [] when
 * nothing lines up (never a thin placeholder link).
 */
export async function getGuidesForPart(
  opts: { categorySlug?: string | null; models?: string[] },
  limit = 3,
): Promise<BlogCard[]> {
  const tags = new Set<string>();
  if (opts.categorySlug) {
    for (const t of CATEGORY_SLUG_TO_BLOG_TAG[opts.categorySlug] ?? []) tags.add(t);
  }
  for (const m of opts.models ?? []) {
    const slug = m.toLowerCase().replace(/\s+/g, "-");
    tags.add(slug);
  }
  if (!tags.size) return [];
  return db.blogPost.findMany({
    where: { published: true, tags: { hasSome: [...tags] } },
    orderBy: { publishedAt: "desc" },
    take: limit,
    select: BLOG_CARD_SELECT,
  });
}
