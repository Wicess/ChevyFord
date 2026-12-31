"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/auth";

/** Owner replies in a thread. Inserts an ADMIN message, bumps the customer's
 *  unread counter and the thread timestamp. */
export async function replyAction(formData: FormData) {
  await requireAdmin();
  const threadId = String(formData.get("threadId") ?? "");
  const publicId = String(formData.get("publicId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!body) return;

  await db.$transaction(async (tx) => {
    await tx.chatMessage.create({
      data: { threadId, sender: "ADMIN", body, deliveredAt: new Date() },
    });
    await tx.chatThread.update({
      where: { id: threadId },
      data: {
        lastMessageAt: new Date(),
        unreadForCustomer: { increment: 1 },
        unreadForAdmin: 0,
      },
    });
  });
  revalidatePath(`/admin/chat/${publicId}`);
  revalidatePath("/admin/chat");
}

/** Mark a thread read for the admin (clear the badge). */
export async function markReadAction(formData: FormData) {
  await requireAdmin();
  const threadId = String(formData.get("threadId") ?? "");
  const publicId = String(formData.get("publicId") ?? "");
  await db.chatThread.update({ where: { id: threadId }, data: { unreadForAdmin: 0 } });
  revalidatePath(`/admin/chat/${publicId}`);
  revalidatePath("/admin/chat");
}

export async function hideThreadAction(formData: FormData) {
  await requireAdmin();
  const threadId = String(formData.get("threadId") ?? "");
  await db.chatThread.update({ where: { id: threadId }, data: { hidden: true } });
  revalidatePath("/admin/chat");
}
