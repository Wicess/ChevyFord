import { notFound } from "next/navigation";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { ChatInbox } from "../chat-inbox";

export const dynamic = "force-dynamic";

export const metadata = { title: "Chat" };

/**
 * Deep-link target for an ntfy chat alert (`/admin/chat/<publicId>`). Renders
 * the same inbox as /admin/chat and auto-opens the referenced thread, so a
 * tapped notification lands straight in the conversation with no loss of the
 * full inbox around it.
 */
export default async function ChatThreadPage({ params }: { params: Promise<{ publicId: string }> }) {
  await requirePath("/admin/chat");
  const { publicId } = await params;

  const exists = await db.chatThread.findUnique({ where: { publicId }, select: { id: true } });
  if (!exists) notFound();

  const topic = process.env.NTFY_TOPIC_CHAT?.trim();
  const hasToken = !!process.env.NTFY_TOKEN?.trim();
  const ntfySignalUrl = topic && !hasToken ? `https://ntfy.sh/${encodeURIComponent(topic)}/sse` : null;

  return (
    <div className="sm:p-6 lg:p-0">
      <ChatInbox ntfySignalUrl={ntfySignalUrl} initialPublicId={publicId} />
    </div>
  );
}
