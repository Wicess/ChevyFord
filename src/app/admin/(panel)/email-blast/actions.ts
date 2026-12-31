"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";
import { sendBlastShift } from "@/lib/email-blast";

function str(fd: FormData, k: string): string | null {
  const v = String(fd.get(k) ?? "").trim();
  return v || null;
}

export async function createBlastAction(formData: FormData) {
  await requireAdmin();
  const subject = str(formData, "subject");
  const heading = str(formData, "heading");
  const body = str(formData, "body");
  if (!subject || !heading || !body) {
    redirect("/admin/email-blast?error=Subject%2C+heading+and+body+are+required");
  }
  const shiftSize = Math.max(1, Math.min(2000, parseInt(String(formData.get("shiftSize") ?? "100"), 10) || 100));
  await db.emailBlast.create({
    data: {
      subject: subject!,
      heading: heading!,
      body: body!,
      preheader: str(formData, "preheader"),
      eyebrow: str(formData, "eyebrow"),
      ctaLabel: str(formData, "ctaLabel") ?? "Shop Now",
      ctaUrl: str(formData, "ctaUrl"),
      priceText: str(formData, "priceText"),
      compareAtText: str(formData, "compareAtText"),
      urgency: str(formData, "urgency"),
      campaignTag: str(formData, "campaignTag") ?? `blast-${Date.now().toString(36)}`,
      shiftSize,
      showUnsubscribe: formData.get("showUnsubscribe") !== "off",
    },
  });
  revalidatePath("/admin/email-blast");
  redirect("/admin/email-blast?created=1");
}

export async function sendShiftAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const res = await sendBlastShift(id);
  revalidatePath("/admin/email-blast");
  const msg = res.done
    ? `Blast complete — everyone covered.`
    : `Shift sent: ${res.sent} ok${res.failed ? `, ${res.failed} failed` : ""} · ${res.remaining} left.`;
  redirect(`/admin/email-blast?shift=${encodeURIComponent(msg)}`);
}

export async function deleteBlastAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  await db.emailBlast.delete({ where: { id } });
  revalidatePath("/admin/email-blast");
}
