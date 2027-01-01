import "server-only";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { BlogPostInput } from "./post-payload";
import { renderBlogBody, tiptapToPlainText, countWords, readingMinutes } from "./render";

/** Tombstone key for a deleted post. Prefixed because DeletedSlug.slug is
 *  unique across kinds, and a post may share a slug with a category. */
export const blogTombstone = (slug: string) => `blog/${slug}`;

/**
 * Column values shared by create + update. Meta fields are left null when
 * blank: the page falls back to the title / excerpt, and the root layout adds
 * the brand, so nothing here appends a brand suffix (that would double-brand
 * the SERP title).
 */
export function postColumns(data: BlogPostInput) {
  const plain = tiptapToPlainText(data.bodyJson);
  const wordCount = countWords(plain);
  const html = renderBlogBody(data.bodyJson);
  const title = data.title.trim();
  return {
    title,
    subtitle: data.subtitle?.trim() || null,
    excerpt: data.excerpt?.trim() || plain.slice(0, 240) || null,
    contentJson: (data.bodyJson ?? Prisma.DbNull) as Prisma.InputJsonValue,
    contentHtml: html || null,
    heroImageUrl: data.heroImageUrl || null,
    heroImageAlt: data.heroImageAlt?.trim() || (data.heroImageUrl ? title : null),
    metaTitle: data.metaTitle?.trim() || null,
    metaDescription: data.metaDescription?.trim() || data.excerpt?.trim() || plain.slice(0, 158) || null,
    tags: Array.from(new Set(data.tags.map((t) => t.toLowerCase()))),
    partSlugs: Array.from(new Set(data.partSlugs)),
    resources: data.resources.length ? data.resources : Prisma.DbNull,
    faqs: data.faqs.length ? data.faqs : Prisma.DbNull,
    wordCount,
    readingMinutes: readingMinutes(wordCount),
    isFeatured: data.isFeatured,
    authorId: data.authorId || null,
    published: data.status === "PUBLISHED",
  };
}

/** Posts surface on /blog, guide pages, part pages (guides for this part) and
 *  the sitemap, all on a 1h timer — refresh the lot on save. */
export function revalidateBlog(slug?: string) {
  revalidatePath("/", "layout");
  if (slug) revalidatePath(`/blog/${slug}`);
}

export async function slugTaken(slug: string, exceptId?: string): Promise<boolean> {
  const hit = await db.blogPost.findUnique({ where: { slug }, select: { id: true } });
  return !!hit && hit.id !== exceptId;
}
