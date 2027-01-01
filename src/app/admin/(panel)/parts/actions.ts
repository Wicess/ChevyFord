"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import sharp from "sharp";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";
import { PARTS_TAG } from "@/lib/catalog";
import { slugify } from "@/lib/utils";
import { uploadObject, deleteObject, publicUrl } from "@/lib/r2";
import { generatePartContent, saveOwnerContent } from "@/lib/part-content/index";

function cents(v: FormDataEntryValue | null): number {
  const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
}
function intOr(v: FormDataEntryValue | null, fallback: number): number {
  const n = parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) ? n : fallback;
}

const CONDITIONS = ["NEW", "OEM", "REMANUFACTURED", "USED"] as const;

const CONTENT_FIELDS = {
  name: true, brand: true, mpn: true, oemPartNumber: true, condition: true, categoryId: true,
  description: true, shortDescription: true, installNotes: true, warranty: true, offRoadOnly: true, carbEo: true, content: true,
} as const;
/** The listing fields the researched content is built from (not price, stock or flags). */
function contentKey(p: { name: string; brand: string | null; mpn: string | null; oemPartNumber: string | null; condition: string; categoryId: string | null; description: string | null; shortDescription: string | null; installNotes: string | null; warranty: string | null; offRoadOnly: boolean; carbEo: string | null }): string {
  return JSON.stringify([p.name, p.brand, p.mpn, p.oemPartNumber, p.condition, p.categoryId, p.description, p.shortDescription, p.installNotes, p.warranty, p.offRoadOnly, p.carbEo]);
}

/** Update a part's core merchandising fields. */
export async function updatePartAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const compareAt = cents(formData.get("compareAtDollars"));
  const before = await db.part.findUnique({ where: { id }, select: CONTENT_FIELDS });

  const updated = await db.part.update({
    where: { id },
    data: {
      name: String(formData.get("name") ?? "").trim(),
      brand: String(formData.get("brand") ?? "").trim() || null,
      sku: String(formData.get("sku") ?? "").trim() || null,
      mpn: String(formData.get("mpn") ?? "").trim() || null,
      oemPartNumber: String(formData.get("oemPartNumber") ?? "").trim() || null,
      condition: z.enum(CONDITIONS).parse(formData.get("condition")),
      priceCents: cents(formData.get("priceDollars")),
      compareAtCents: compareAt > 0 ? compareAt : null,
      stock: intOr(formData.get("stock"), 0),
      categoryId: String(formData.get("categoryId") ?? "") || null,
      active: formData.get("active") === "on",
      featured: formData.get("featured") === "on",
      oversized: formData.get("oversized") === "on",
      offRoadOnly: formData.get("offRoadOnly") === "on",
      carbEo: String(formData.get("carbEo") ?? "").trim() || null,
      shortDescription: String(formData.get("shortDescription") ?? "").trim() || null,
      description: String(formData.get("description") ?? "").trim() || null,
      installNotes: String(formData.get("installNotes") ?? "").trim() || null,
      warranty: String(formData.get("warranty") ?? "").trim() || null,
      metaTitle: String(formData.get("metaTitle") ?? "").trim() || null,
      metaDescription: String(formData.get("metaDescription") ?? "").trim() || null,
    },
  });
  // Research + write the page content AFTER the response (never blocks the save). Runs when a
  // field the content is built from changed, or the part has none yet. Owner/agent content is
  // left alone by the engine itself.
  if (!before || before.content == null || contentKey(before) !== contentKey(updated)) {
    after(() => generatePartContent(id).then(() => undefined));
  }
  revalidatePath(`/admin/parts/${id}/edit`);
  revalidatePath("/admin/parts");
  const slug = String(formData.get("slug") ?? "");
  if (slug) revalidatePath(`/parts/${slug}`);
  revalidateTag(PARTS_TAG); // bust the public catalog read cache
}

/** Quick active/draft toggle from the list. */
export async function togglePartActiveAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const next = formData.get("active") === "true";
  await db.part.update({ where: { id }, data: { active: next } });
  revalidatePath("/admin/parts");
  revalidateTag(PARTS_TAG);
}

export async function addFitmentAction(formData: FormData) {
  await requireAdmin();
  const partId = String(formData.get("partId") ?? "");
  const vehicleId = String(formData.get("vehicleId") ?? "");
  const notes = String(formData.get("notes") ?? "").trim() || null;
  if (!vehicleId) return;
  // Unique [partId, vehicleId] — ignore a duplicate rather than error.
  await db.fitment.upsert({
    where: { partId_vehicleId: { partId, vehicleId } },
    create: { partId, vehicleId, notes },
    update: { notes },
  });
  revalidatePath(`/admin/parts/${partId}/edit`);
  revalidateTag(PARTS_TAG); // fitment changes affect the public part + hub pages
}

export async function removeFitmentAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const partId = String(formData.get("partId") ?? "");
  await db.fitment.delete({ where: { id } });
  revalidatePath(`/admin/parts/${partId}/edit`);
  revalidateTag(PARTS_TAG);
}

/** "Regenerate content": research + write again, after the response. Owner/agent copy is only
 *  replaced when the "replace" box is ticked. */
export async function regeneratePartContentAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const force = formData.get("replaceOwner") === "on";
  after(() => generatePartContent(id, { force }).then(() => undefined));
  revalidatePath(`/admin/parts/${id}/edit`);
}

/** Owner edit of the summary and FAQs. Marks the content as owner-written so automation never overwrites it. */
export async function saveOwnerContentAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const summary = String(formData.get("summary") ?? "");
  const faqs: { question: string; answer: string }[] = [];
  for (let i = 0; i < 10; i++) {
    const question = String(formData.get(`faqQ${i}`) ?? "").trim();
    const answer = String(formData.get(`faqA${i}`) ?? "").trim();
    if (question && answer) faqs.push({ question, answer });
  }
  const res = await saveOwnerContent(id, { summary, faqs });
  revalidatePath(`/admin/parts/${id}/edit`);
  if (!res.ok) redirect(`/admin/parts/${id}/edit?contentError=${encodeURIComponent(res.message)}`);
  redirect(`/admin/parts/${id}/edit?contentSaved=1`);
}

/** Make a slug unique by appending -2, -3, … if the base is taken. */
async function uniquePartSlug(base: string): Promise<string> {
  const root = slugify(base) || "part";
  let slug = root;
  for (let n = 2; n < 1000; n++) {
    const hit = await db.part.findUnique({ where: { slug }, select: { id: true } });
    if (!hit) return slug;
    slug = `${root}-${n}`;
  }
  return `${root}-${Date.now()}`;
}

/** Create a new part as a draft, then jump to the full editor to finish it
 *  (fitment, images, content). Starts inactive so nothing thin goes live by accident. */
export async function createPartAction(formData: FormData) {
  await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect(`/admin/parts?createError=${encodeURIComponent("Name is required")}`);
  const categoryId = String(formData.get("categoryId") ?? "") || null;
  const part = await db.part.create({
    data: {
      name,
      slug: await uniquePartSlug(name),
      condition: z.enum(CONDITIONS).parse(formData.get("condition") || "NEW"),
      priceCents: cents(formData.get("priceDollars")),
      stock: intOr(formData.get("stock"), 0),
      categoryId,
      active: false, // draft until the owner finishes + publishes from the editor
    },
    select: { id: true },
  });
  revalidatePath("/admin/parts");
  revalidateTag(PARTS_TAG);
  redirect(`/admin/parts/${part.id}/edit?created=1`);
}

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

/** Upload a product photo to R2 (WebP) and attach it to the part. */
export async function addPartImageAction(formData: FormData) {
  await requireAdmin();
  const partId = String(formData.get("partId") ?? "");
  if (!partId) return;
  const part = await db.part.findUnique({ where: { id: partId }, select: { slug: true } });
  if (!part) return;
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) {
    redirect(`/admin/parts/${partId}/edit?imageError=${encodeURIComponent("Choose an image file")}`);
  }
  const f = file as File;
  if (f.size > MAX_IMAGE_BYTES) {
    redirect(`/admin/parts/${partId}/edit?imageError=${encodeURIComponent("Image is larger than 12MB")}`);
  }
  let webp: Buffer;
  try {
    webp = await sharp(Buffer.from(await f.arrayBuffer()))
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    redirect(`/admin/parts/${partId}/edit?imageError=${encodeURIComponent("That file is not a valid image")}`);
  }
  const last = await db.partImage.findFirst({
    where: { partId },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  const position = (last?.position ?? -1) + 1;
  const key = `parts/${part.slug}/${Date.now()}-${position}.webp`;
  const alt = String(formData.get("alt") ?? "").trim() || null;
  const { publicUrl: url } = await uploadObject({ key, body: webp!, contentType: "image/webp" });
  await db.partImage.create({ data: { partId, url, alt, position } });
  revalidatePath(`/admin/parts/${partId}/edit`);
  if (part.slug) revalidatePath(`/parts/${part.slug}`);
  revalidateTag(PARTS_TAG);
}

/** Detach a product photo and delete the R2 object behind it. */
export async function removePartImageAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const partId = String(formData.get("partId") ?? "");
  const img = await db.partImage.findUnique({ where: { id }, select: { url: true } });
  if (img?.url) {
    // Derive the R2 key by stripping the public base; ignore failures (DB row is the source of truth).
    const base = publicUrl("");
    const key = img.url.startsWith(base) ? img.url.slice(base.length) : null;
    if (key) {
      try { await deleteObject(key); } catch { /* object may already be gone */ }
    }
  }
  await db.partImage.delete({ where: { id } });
  const part = partId ? await db.part.findUnique({ where: { id: partId }, select: { slug: true } }) : null;
  revalidatePath(`/admin/parts/${partId}/edit`);
  if (part?.slug) revalidatePath(`/parts/${part.slug}`);
  revalidateTag(PARTS_TAG);
}

/**
 * Delete a part from the admin list. A part with order history or reviews is
 * unpublished instead, so past orders keep their link and approved reviews
 * (which cascade with the part) are never lost. A real delete
 * tombstones the slug (DeletedSlug) so the URL can answer 410 Gone rather than
 * 404, which tells search engines the page was removed on purpose.
 */
export async function deletePartAction(id: string): Promise<{ ok: boolean; action?: "archived" | "deleted"; error?: string }> {
  await requireAdmin();
  const part = await db.part.findUnique({
    where: { id },
    select: { slug: true, _count: { select: { orderItems: true, reviews: true } } },
  });
  if (!part) return { ok: false, error: "Part not found" };
  const keep = part._count.orderItems > 0 || part._count.reviews > 0;
  if (keep) {
    await db.part.update({ where: { id }, data: { active: false } });
  } else {
    await db.$transaction([
      db.deletedSlug.upsert({ where: { slug: part.slug }, create: { slug: part.slug, kind: "part" }, update: { kind: "part" } }),
      db.part.delete({ where: { id } }),
    ]);
  }
  revalidatePath("/admin/parts");
  revalidatePath(`/parts/${part.slug}`);
  revalidateTag(PARTS_TAG);
  return { ok: true, action: keep ? "archived" : "deleted" };
}
