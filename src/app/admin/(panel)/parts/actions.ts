"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";
import { PARTS_TAG } from "@/lib/catalog";

function cents(v: FormDataEntryValue | null): number {
  const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
}
function intOr(v: FormDataEntryValue | null, fallback: number): number {
  const n = parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) ? n : fallback;
}

const CONDITIONS = ["NEW", "OEM", "REMANUFACTURED", "USED"] as const;

/** Update a part's core merchandising fields. */
export async function updatePartAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const compareAt = cents(formData.get("compareAtDollars"));

  await db.part.update({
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
