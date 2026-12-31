import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { replyAction, hideThreadAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function ChatThreadPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  await requirePath("/admin/chat");
  const { publicId } = await params;

  const thread = await db.chatThread.findUnique({
    where: { publicId },
    include: { messages: { orderBy: { createdAt: "asc" }, take: 500 } },
  });
  if (!thread) notFound();

  // Clear the admin unread badge on open.
  if (thread.unreadForAdmin > 0) {
    await db.chatThread.update({ where: { id: thread.id }, data: { unreadForAdmin: 0 } });
  }

  return (
    <div className="max-w-2xl">
      <PageHeader
        title={thread.name ?? thread.email ?? "Conversation"}
        subtitle={thread.email ?? undefined}
        action={
          <Link href="/admin/chat" className="text-sm text-primary hover:underline">
            ← Inbox
          </Link>
        }
      />

      <div className="mb-4 space-y-2 rounded-lg border bg-card p-4">
        {thread.messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">No messages.</p>
        ) : (
          thread.messages
            .filter((m) => !m.deletedAt)
            .map((m) => (
              <div
                key={m.id}
                className={cn(
                  "max-w-[80%] rounded-lg px-3 py-2 text-sm",
                  m.sender === "ADMIN"
                    ? "ml-auto bg-accent text-accent-foreground"
                    : m.sender === "SYSTEM"
                      ? "mx-auto bg-muted text-xs text-muted-foreground"
                      : "bg-muted",
                )}
              >
                {m.attachmentUrl ? (
                  <a
                    href={m.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    {m.attachmentType?.startsWith("image/") ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={m.attachmentUrl}
                        alt={m.attachmentName ?? "Attachment"}
                        className="mb-1 max-h-72 w-full rounded-md border object-contain"
                        loading="lazy"
                      />
                    ) : (
                      <span className="mb-1 block underline">{m.attachmentName ?? "Attachment"}</span>
                    )}
                  </a>
                ) : null}
                {m.body?.trim() ? <span className="whitespace-pre-wrap">{m.body}</span> : null}
              </div>
            ))
        )}
      </div>

      <form action={replyAction} className="space-y-2">
        <input type="hidden" name="threadId" value={thread.id} />
        <input type="hidden" name="publicId" value={thread.publicId} />
        <textarea
          name="body"
          rows={3}
          required
          placeholder="Reply…"
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="flex items-center justify-between">
          <Button type="submit">Send reply</Button>
        </div>
      </form>

      <form action={hideThreadAction} className="mt-4 border-t pt-4">
        <input type="hidden" name="threadId" value={thread.id} />
        <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground">
          Archive thread
        </Button>
      </form>
    </div>
  );
}
