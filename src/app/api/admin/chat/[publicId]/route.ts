import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/auth";
import { db } from "@/lib/db";
import {
  getAdminThreadView,
  adminPostToThread,
  editChatMessage,
  deleteChatMessage,
  emailAdminMessage,
  setThreadMuted,
  setThreadBlocked,
  setThreadStatus,
  deleteThread,
  isThreadBlocked,
} from "@/lib/chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Full thread view (messages + customer profile). Opening it marks the
 *  customer's messages read and clears the admin unread badge. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ publicId: string }> }) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { publicId } = await ctx.params;
  const view = await getAdminThreadView(publicId);
  if (!view) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const blocked = await isThreadBlocked(publicId);
  return NextResponse.json({
    thread: { publicId: view.publicId, customerOnline: view.customerOnline, muted: view.muted, blocked },
    customer: view.details,
    messages: view.messages,
  });
}

const ActionSchema = z.object({
  action: z.enum([
    "read",
    "reply",
    "edit",
    "delete-message",
    "email-message",
    "mute",
    "unmute",
    "block",
    "unblock",
    "close",
    "open",
    "pin",
    "unpin",
  ]),
  body: z.string().optional(),
  messageId: z.string().optional(),
  attachment: z
    .object({ url: z.string().url(), contentType: z.string().optional(), name: z.string().optional() })
    .nullish(),
});

export async function POST(req: NextRequest, ctx: { params: Promise<{ publicId: string }> }) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { publicId } = await ctx.params;
  const parsed = ActionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const { action, body, messageId, attachment } = parsed.data;

  switch (action) {
    case "pin":
    case "unpin": {
      await db.chatThread.update({
        where: { publicId },
        data: { pinnedAt: action === "pin" ? new Date() : null },
      }).catch(() => null);
      return NextResponse.json({ ok: true });
    }
    case "read": {
      const thread = await db.chatThread.findUnique({ where: { publicId }, select: { id: true } });
      if (thread) {
        const { markRead } = await import("@/lib/chat");
        await markRead(thread.id, "ADMIN");
      }
      return NextResponse.json({ ok: true });
    }
    case "reply": {
      const res = await adminPostToThread(publicId, {
        body,
        attachmentUrl: attachment?.url ?? null,
        attachmentType: attachment?.contentType ?? null,
        attachmentName: attachment?.name ?? null,
      });
      if (!res.ok) return NextResponse.json(res, { status: 400 });
      // Hand back the freshly-created message so the client can drop its
      // optimistic row in for it without waiting on the next poll.
      const thread = await db.chatThread.findUnique({ where: { publicId }, select: { id: true } });
      const message = thread
        ? await db.chatMessage.findFirst({
            where: { threadId: thread.id, sender: "ADMIN" },
            orderBy: { createdAt: "desc" },
            select: {
              id: true, sender: true, body: true, createdAt: true,
              attachmentUrl: true, attachmentType: true, attachmentName: true,
              deliveredAt: true, readAt: true, editedAt: true, deletedAt: true,
            },
          })
        : null;
      return NextResponse.json({
        ok: true,
        message: message && {
          ...message,
          createdAt: message.createdAt.toISOString(),
          deliveredAt: message.deliveredAt?.toISOString() ?? null,
          readAt: message.readAt?.toISOString() ?? null,
          editedAt: message.editedAt?.toISOString() ?? null,
          deleted: !!message.deletedAt,
        },
      });
    }
    case "edit": {
      if (!messageId || !body) return NextResponse.json({ error: "Missing fields" }, { status: 400 });
      const res = await editChatMessage(messageId, body);
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }
    case "delete-message": {
      if (!messageId) return NextResponse.json({ error: "Missing messageId" }, { status: 400 });
      const res = await deleteChatMessage(messageId);
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }
    case "email-message": {
      if (!messageId) return NextResponse.json({ error: "Missing messageId" }, { status: 400 });
      const res = await emailAdminMessage(publicId, messageId);
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }
    case "mute":
      return NextResponse.json(await setThreadMuted(publicId, true));
    case "unmute":
      return NextResponse.json(await setThreadMuted(publicId, false));
    case "block": {
      const res = await setThreadBlocked(publicId, true);
      if (res.ok) await setThreadStatus(publicId, "CLOSED");
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }
    case "unblock":
      return NextResponse.json(await setThreadBlocked(publicId, false), { status: 200 });
    case "close":
      return NextResponse.json(await setThreadStatus(publicId, "CLOSED"));
    case "open":
      return NextResponse.json(await setThreadStatus(publicId, "OPEN"));
  }
}

/** Permanently delete the whole conversation. */
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ publicId: string }> }) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { publicId } = await ctx.params;
  return NextResponse.json(await deleteThread(publicId));
}
