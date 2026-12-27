"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";

function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Create a draft post. Rich content is edited after creation. */
export async function createPostAction(formData: FormData) {
  await requireAdmin();
  const title = String(formData.get("title") ?? "").trim();
  if (!title) throw new Error("Title is required.");
  let slug = slugify(String(formData.get("slug") ?? "") || title);

  // Ensure uniqueness.
  if (await db.blogPost.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }

  const post = await db.blogPost.create({
    data: { title, slug, published: false },
    select: { id: true },
  });
  revalidatePath("/admin/blog");
  redirect(`/admin/blog/${post.id}`);
}

/** Update metadata, body HTML, tags and publish state. */
export async function updatePostAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const published = formData.get("published") === "on";
  const tags = String(formData.get("tags") ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  const existing = await db.blogPost.findUnique({
    where: { id },
    select: { slug: true, publishedAt: true },
  });

  await db.blogPost.update({
    where: { id },
    data: {
      title: String(formData.get("title") ?? "").trim(),
      excerpt: String(formData.get("excerpt") ?? "").trim() || null,
      contentHtml: String(formData.get("contentHtml") ?? "").trim() || null,
      heroImageUrl: String(formData.get("heroImageUrl") ?? "").trim() || null,
      heroImageAlt: String(formData.get("heroImageAlt") ?? "").trim() || null,
      metaTitle: String(formData.get("metaTitle") ?? "").trim() || null,
      metaDescription: String(formData.get("metaDescription") ?? "").trim() || null,
      tags,
      published,
      // Set publishedAt once, on first publish; keep it stable thereafter.
      publishedAt: published ? (existing?.publishedAt ?? new Date()) : existing?.publishedAt ?? null,
    },
  });
  revalidatePath("/admin/blog");
  revalidatePath(`/admin/blog/${id}`);
  if (existing?.slug) revalidatePath(`/blog/${existing.slug}`);
  revalidatePath("/blog");
}

export async function deletePostAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  await db.blogPost.delete({ where: { id } });
  revalidatePath("/admin/blog");
}
