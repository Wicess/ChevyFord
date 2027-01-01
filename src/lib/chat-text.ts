/**
 * Chat bodies can carry `[[copy:VALUE]]` tap-to-copy tokens (rendered as chips
 * by components/chat/message-body). Anywhere a body is shown as plain text —
 * emails, push/ntfy previews, thread-list snippets — unwrap them to the value.
 */
export function plainMessageText(body: string | null | undefined): string {
  if (/^\s*\[\[review:[^\]]+\]\]\s*$/.test(body ?? "")) return "⭐ Rate your order";
  return (body ?? "").replace(/\[\[copy:([^\]]+)\]\]/g, (_, v: string) => v.trim());
}
