"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";

export async function moderateReviewAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = z.enum(["APPROVED", "REJECTED", "PENDING"]).parse(formData.get("status"));
  await db.review.update({ where: { id }, data: { status } });
  revalidatePath("/admin/reviews");
}

export async function deleteReviewAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  await db.review.delete({ where: { id } });
  revalidatePath("/admin/reviews");
}
