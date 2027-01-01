"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { db } from "@/lib/db";
import { requirePath } from "@/lib/admin-guard";
import { uploadObject } from "@/lib/r2";
import { broadcastPush, pushConfigured } from "@/lib/webpush";
import { ANNOUNCEMENTS_TAG } from "@/lib/announcements";
import { SITE_URL } from "@/lib/constants";

function str(fd: FormData, k: string): string | null {
  const v = String(fd.get(k) ?? "").trim();
  return v || null;
}

/** Upload an optional hero image (WebP) to R2; returns the public URL or the
 *  existing one when no new file was chosen. */
async function resolveHeroImage(fd: FormData, existing: string | null): Promise<string | null> {
  // The editor uploads the image itself and always posts the final value —
  // empty means the owner removed it.
  if (fd.has("heroImageUrl")) return str(fd, "heroImageUrl");
  const pasted = str(fd, "imageUrl");
  if (pasted) return pasted;
  const file = fd.get("imageFile");
  if (file instanceof File && file.size > 0) {
    const webp = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    const key = `announcements/${Date.now()}.webp`;
    const { publicUrl } = await uploadObject({ key, body: webp, contentType: "image/webp" });
    return publicUrl;
  }
  return existing;
}

export async function createAnnouncementAction(formData: FormData) {
  await requirePath("/admin/announcements");
  const title = str(formData, "title");
  const message = str(formData, "message");
  if (!title || !message) redirect("/admin/announcements/new?error=Title+and+message+are+required");

  const scheduledRaw = str(formData, "scheduledAt");
  const a = await db.announcement.create({
    data: {
      title: title!,
      message: message!,
      content: str(formData, "content"),
      link: str(formData, "link"),
      heroImageUrl: await resolveHeroImage(formData, null),
      published: formData.get("published") === "on",
      scheduledAt: scheduledRaw ? new Date(scheduledRaw) : null,
    },
    select: { id: true },
  });
  revalidatePath("/admin/announcements");
  revalidateTag(ANNOUNCEMENTS_TAG);
  if (await pushAfterSave(formData, a.id)) redirect("/admin/announcements");
  redirect(`/admin/announcements/${a.id}/edit?saved=1`);
}

export async function updateAnnouncementAction(formData: FormData) {
  await requirePath("/admin/announcements");
  const id = String(formData.get("id") ?? "");
  const existing = await db.announcement.findUnique({
    where: { id },
    select: { heroImageUrl: true },
  });
  if (!existing) redirect("/admin/announcements");
  const scheduledRaw = str(formData, "scheduledAt");
  await db.announcement.update({
    where: { id },
    data: {
      title: String(formData.get("title") ?? "").trim(),
      message: String(formData.get("message") ?? "").trim(),
      content: str(formData, "content"),
      link: str(formData, "link"),
      heroImageUrl: await resolveHeroImage(formData, existing!.heroImageUrl),
      published: formData.get("published") === "on",
      scheduledAt: scheduledRaw ? new Date(scheduledRaw) : null,
    },
  });
  revalidatePath("/admin/announcements");
  revalidatePath(`/admin/announcements/${id}/edit`);
  revalidatePath(`/announcements/${id}`);
  revalidateTag(ANNOUNCEMENTS_TAG);
  if (await pushAfterSave(formData, id)) redirect("/admin/announcements");
  redirect(`/admin/announcements/${id}/edit?saved=1`);
}

export async function togglePublishAction(formData: FormData) {
  await requirePath("/admin/announcements");
  const id = String(formData.get("id") ?? "");
  const next = formData.get("published") === "true";
  await db.announcement.update({ where: { id }, data: { published: next } });
  revalidatePath("/admin/announcements");
  revalidateTag(ANNOUNCEMENTS_TAG);
}

export async function deleteAnnouncementAction(formData: FormData) {
  await requirePath("/admin/announcements");
  const id = String(formData.get("id") ?? "");
  await db.announcement.delete({ where: { id } });
  revalidatePath("/admin/announcements");
  revalidateTag(ANNOUNCEMENTS_TAG);
}

/** Broadcast the announcement to all push subscribers. No-op (zeros) until VAPID
 *  is configured. Records delivery tallies back onto the announcement. */
export async function pushAnnouncementAction(formData: FormData) {
  await requirePath("/admin/announcements");
  await sendAnnouncementPush(String(formData.get("id") ?? ""));
  revalidatePath("/admin/announcements");
}

async function sendAnnouncementPush(id: string) {
  const a = await db.announcement.findUnique({ where: { id } });
  if (!a) redirect("/admin/announcements");
  if (!pushConfigured()) {
    redirect("/admin/announcements?error=Push+is+not+configured+%28set+VAPID+keys%29");
  }
  const result = await broadcastPush({
    title: a!.title,
    body: a!.message,
    url: a!.link ?? `${SITE_URL}/announcements/${a!.id}`,
    announcementId: a!.id,
  });
  await db.announcement.update({
    where: { id },
    data: {
      pushed: true,
      pushSentAt: new Date(),
      sentCount: { increment: result.sent },
      failedCount: { increment: result.failed },
      prunedCount: { increment: result.pruned },
    },
  });
}

/** "Save & send push": the announcement goes live and out in one step. */
async function pushAfterSave(formData: FormData, id: string): Promise<boolean> {
  if (formData.get("then") !== "push") return false;
  await db.announcement.update({ where: { id }, data: { published: true } });
  await sendAnnouncementPush(id);
  revalidatePath("/admin/announcements");
  revalidateTag(ANNOUNCEMENTS_TAG);
  return true;
}
