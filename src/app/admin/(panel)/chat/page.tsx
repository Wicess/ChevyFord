import { requirePath } from "@/lib/admin-guard";
import { PageHeader } from "@/components/admin/ui";
import { ChatInbox } from "./chat-inbox";

export const dynamic = "force-dynamic";

export const metadata = { title: "Chat" };

/**
 * Owner's chat inbox — WHAM-parity: thread list + conversation + profile, all
 * three receipts (read = torch-red), edit/delete, attachments, mute, block,
 * email-to-customer, and instant ntfy realtime.
 *
 * Refresh is event-driven: the inbox holds one browser EventSource to the
 * shared NTFY_TOPIC_CHAT topic on ntfy.sh and only queries Neon when a message
 * actually arrives, so leaving it open all day doesn't keep the DB awake. The
 * SSE URL is resolved server-side and handed only to this admin-gated page.
 * Enabled only for an unprotected topic on ntfy.sh — EventSource can't send an
 * auth header, and the storefront CSP allowlists only ntfy.sh — otherwise the
 * inbox falls back to idle-paused polling.
 */
export default async function AdminChatPage() {
  await requirePath("/admin/chat");

  const topic = process.env.NTFY_TOPIC_CHAT?.trim();
  const hasToken = !!process.env.NTFY_TOKEN?.trim();
  const ntfySignalUrl = topic && !hasToken ? `https://ntfy.sh/${encodeURIComponent(topic)}/sse` : null;

  return (
    <div>
      <div className="mb-4 sm:hidden">
        <PageHeader title="Chat" subtitle="Customer messages" />
      </div>
      <ChatInbox ntfySignalUrl={ntfySignalUrl} />
    </div>
  );
}
