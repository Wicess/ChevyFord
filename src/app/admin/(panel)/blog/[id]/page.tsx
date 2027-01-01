import { notFound } from "next/navigation";
import type { JSONContent } from "@tiptap/react";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { PostForm, type PostFormInitial } from "@/components/admin/blog/post-form";
import { loadPostFormData } from "@/lib/blog-editor/form-data";

export const dynamic = "force-dynamic";

export default async function EditBlogPostPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePath("/admin/blog");
  const { id } = await params;
  const [post, { authors, parts, tagSuggestions }] = await Promise.all([
    db.blogPost.findUnique({ where: { id } }),
    loadPostFormData(),
  ]);
  if (!post) notFound();

  const initial: PostFormInitial = {
    id: post.id,
    title: post.title,
    slug: post.slug,
    subtitle: post.subtitle ?? "",
    excerpt: post.excerpt ?? "",
    bodyJson: (post.contentJson as unknown as JSONContent) ?? null,
    bodyHtml: post.contentHtml,
    urlLocked: post.publishedAt !== null,
    heroImageUrl: post.heroImageUrl,
    heroImageAlt: post.heroImageAlt ?? "",
    metaTitle: post.metaTitle ?? "",
    metaDescription: post.metaDescription ?? "",
    authorId: post.authorId ?? "",
    tags: post.tags,
    partSlugs: post.partSlugs,
    resources: Array.isArray(post.resources) ? (post.resources as Array<{ label: string; url: string }>) : [],
    faqs: Array.isArray(post.faqs) ? (post.faqs as Array<{ question: string; answer: string }>) : [],
    status: post.published ? "PUBLISHED" : "DRAFT",
    isFeatured: post.isFeatured,
  };

  return <PostForm initial={initial} authors={authors} parts={parts} tagSuggestions={tagSuggestions} />;
}
