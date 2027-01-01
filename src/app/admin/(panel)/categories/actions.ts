"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePath } from "@/lib/admin-guard";
import { PARTS_TAG, classifySegment } from "@/lib/catalog";
import { slugify } from "@/lib/utils";

/**
 * Categories appear far beyond their own page — the /parts filters, the
 * category hubs, part breadcrumbs and the sitemap — all served from the
 * PARTS_TAG cache, so any change busts that tag plus the admin list.
 */
function revalidateCategoryChange(...slugs: (string | null | undefined)[]) {
  revalidatePath("/admin/categories");
  revalidatePath("/admin/parts");
  for (const s of slugs) if (s) revalidatePath(`/parts/${s}`);
  revalidatePath("/sitemap.xml");
  revalidateTag(PARTS_TAG);
}

export type CategoryFormState = { error?: string };

function trimOrNull(v: FormDataEntryValue | null): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}
function intOrZero(v: FormDataEntryValue | null): number {
  const n = parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) ? n : 0;
}

/**
 * A category lives at /parts/<slug>, the same URL space as makes and parts, so
 * its slug must not shadow a make hub or an existing part page.
 */
async function slugProblem(slug: string, selfId?: string): Promise<string | null> {
  if (!slug) return "Slug is required";
  if (classifySegment(slug).type === "make") return `"${slug}" is a make page — pick another slug`;
  const [cat, part] = await Promise.all([
    db.partCategory.findFirst({ where: { slug, ...(selfId ? { NOT: { id: selfId } } : {}) }, select: { id: true } }),
    db.part.findUnique({ where: { slug }, select: { id: true } }),
  ]);
  if (cat) return `Slug "${slug}" already exists`;
  if (part) return `"${slug}" is already a part's URL — pick another slug`;
  return null;
}

function fields(formData: FormData, name: string, slug: string) {
  return {
    name,
    slug,
    description: trimOrNull(formData.get("description")),
    metaTitle: trimOrNull(formData.get("metaTitle")),
    metaDescription: trimOrNull(formData.get("metaDescription")),
    heroImageUrl: trimOrNull(formData.get("heroImageUrl")),
    sortOrder: intOrZero(formData.get("sortOrder")),
  };
}

export async function createCategory(_prev: CategoryFormState, formData: FormData): Promise<CategoryFormState> {
  await requirePath("/admin/categories");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Name is required" };
  const slug = slugify(String(formData.get("slug") ?? "") || name).slice(0, 80);
  const problem = await slugProblem(slug);
  if (problem) return { error: problem };
  if (await db.partCategory.findUnique({ where: { name }, select: { id: true } })) {
    return { error: `A category named "${name}" already exists` };
  }

  // Re-creating a deleted category clears its tombstone.
  await db.deletedSlug.deleteMany({ where: { slug, kind: "category" } });
  await db.partCategory.create({ data: fields(formData, name, slug) });
  revalidateCategoryChange(slug);
  redirect(`/admin/categories?saved=${encodeURIComponent(name)}`);
}

export async function updateCategory(
  id: string,
  _prev: CategoryFormState,
  formData: FormData,
): Promise<CategoryFormState> {
  await requirePath("/admin/categories");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Name is required" };
  const slug = slugify(String(formData.get("slug") ?? "") || name).slice(0, 80);
  const problem = await slugProblem(slug, id);
  if (problem) return { error: problem };
  const nameClash = await db.partCategory.findFirst({ where: { name, NOT: { id } }, select: { id: true } });
  if (nameClash) return { error: `A category named "${name}" already exists` };

  const before = await db.partCategory.findUnique({ where: { id }, select: { slug: true } });
  if (!before) return { error: "Category not found" };
  await db.partCategory.update({ where: { id }, data: fields(formData, name, slug) });
  revalidateCategoryChange(before.slug, slug);
  redirect(`/admin/categories?saved=${encodeURIComponent(name)}`);
}

/**
 * Delete a category. Its parts are kept and simply become uncategorised
 * (the relation is onDelete: SetNull); the slug is tombstoned.
 */
export async function deleteCategory(id: string): Promise<{ ok: boolean; error?: string; moved?: number }> {
  await requirePath("/admin/categories");
  const existing = await db.partCategory.findUnique({
    where: { id },
    select: { slug: true, _count: { select: { parts: true } } },
  });
  if (!existing) return { ok: false, error: "Category not found" };
  await db.partCategory.delete({ where: { id } });
  await db.deletedSlug.upsert({
    where: { slug: existing.slug },
    update: { kind: "category" },
    create: { slug: existing.slug, kind: "category" },
  });
  revalidateCategoryChange(existing.slug);
  return { ok: true, moved: existing._count.parts };
}
