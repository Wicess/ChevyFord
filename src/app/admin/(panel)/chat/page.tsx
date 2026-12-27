import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function ChatInboxPage() {
  await requirePath("/admin/chat");
  const threads = await db.chatThread.findMany({
    where: { hidden: false },
    orderBy: { lastMessageAt: "desc" },
    take: 100,
    select: {
      id: true,
      publicId: true,
      name: true,
      email: true,
      unreadForAdmin: true,
      lastMessageAt: true,
      messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true, sender: true } },
    },
  });

  return (
    <div className="max-w-3xl">
      <PageHeader title="Customer messages" subtitle="One thread per person." />

      {threads.length === 0 ? (
        <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">No conversations yet.</p>
      ) : (
        <div className="divide-y rounded-lg border bg-card">
          {threads.map((t) => {
            const last = t.messages[0];
            return (
              <Link
                key={t.id}
                href={`/admin/chat/${t.publicId}`}
                className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium">
                    {t.name ?? t.email ?? "Anonymous"}
                    {t.unreadForAdmin > 0 ? (
                      <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground">
                        {t.unreadForAdmin}
                      </span>
                    ) : null}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {last ? `${last.sender === "ADMIN" ? "You: " : ""}${last.body}` : "No messages"}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {t.lastMessageAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
