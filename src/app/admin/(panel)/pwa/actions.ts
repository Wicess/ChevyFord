"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/auth";
import { broadcastPush, pushConfigured } from "@/lib/webpush";

/** Send a one-off push broadcast to all subscribers (admin composer). */
export async function broadcastPushAction(formData: FormData) {
  await requireAdmin();
  if (!pushConfigured()) {
    redirect("/admin/pwa?error=Push+is+not+configured+%28set+VAPID+keys%29");
  }
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const url = String(formData.get("url") ?? "").trim() || undefined;
  if (!title || !body) redirect("/admin/pwa?error=Title+and+body+are+required");

  const res = await broadcastPush({ title, body, url });
  revalidatePath("/admin/pwa");
  redirect(`/admin/pwa?sent=${res.sent}&failed=${res.failed}&pruned=${res.pruned}`);
}
