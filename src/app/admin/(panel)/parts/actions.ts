"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";
import { PARTS_TAG } from "@/lib/catalog";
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
