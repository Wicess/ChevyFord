"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePath } from "@/lib/admin-guard";
import { REVIEWS_TAG } from "@/lib/reviews";

/**
 * An order review is ONE review saved under every part of the order, shown as
 * one card — so moderating it acts on all of its rows, never leaving some
 * parts live and others pending.
 */
async function reviewScope(id: string) {
  const r = await db.review.findUnique({ where: { id }, select: { id: true, orderId: true } });
  if (!r) return null;
  return r.orderId ? { orderId: r.orderId } : { id: r.id };
}

export async function moderateReviewAction(formData: FormData) {
  await requirePath("/admin/reviews");
  const id = String(formData.get("id") ?? "");
  const status = z.enum(["APPROVED", "REJECTED", "PENDING"]).parse(formData.get("status"));
  const where = await reviewScope(id);
  if (where) await db.review.updateMany({ where, data: { status } });
  revalidatePath("/admin/reviews");
  // Approving/rejecting changes what the public product page + schema show.
  revalidateTag(REVIEWS_TAG);
}

export async function deleteReviewAction(formData: FormData) {
  await requirePath("/admin/reviews");
  const id = String(formData.get("id") ?? "");
  const where = await reviewScope(id);
  if (where) await db.review.deleteMany({ where });
  revalidatePath("/admin/reviews");
  revalidateTag(REVIEWS_TAG);
}
