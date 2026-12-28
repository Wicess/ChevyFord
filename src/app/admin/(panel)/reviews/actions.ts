"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";
import { REVIEWS_TAG } from "@/lib/reviews";

export async function moderateReviewAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = z.enum(["APPROVED", "REJECTED", "PENDING"]).parse(formData.get("status"));
  await db.review.update({ where: { id }, data: { status } });
  revalidatePath("/admin/reviews");
  // Approving/rejecting changes what the public product page + schema show.
  revalidateTag(REVIEWS_TAG);
}

export async function deleteReviewAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  await db.review.delete({ where: { id } });
  revalidatePath("/admin/reviews");
  revalidateTag(REVIEWS_TAG);
}
