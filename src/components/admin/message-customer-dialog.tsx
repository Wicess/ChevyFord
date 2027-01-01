"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Loader2, Send, X } from "lucide-react";

/**
 * Owner-initiated message to a specific customer.
 *
 * Posts to /api/admin/chat/start, which reuses that person's existing thread
 * whenever one can be found — so a message sent from here lands in the SAME
 * conversation they already see on their profile, never a parallel one.
 *
 * The customer sees it on /account/messages, and receives a push notification
 * if they have notifications enabled and we know a device for them.
 */
export function MessageCustomerDialog({
  email,
  name,
  onClose,
}: {
  email: string;
  name?: string | null;
  onClose: () => void;
}) {
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const send = async () => {
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/admin/chat/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, body: text }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error ?? "Send failed");
      toast.success(`Message sent to ${name || email}`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Send failed");
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Message ${name || email}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-zinc-900">Message customer</p>
            <p className="truncate text-[11px] text-zinc-500">{name ? `${name} · ` : ""}{email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-400 hover:bg-zinc-100"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-4">
          <textarea
            ref={inputRef}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              // Ctrl/Cmd+Enter sends. Plain Enter is a newline here — an owner
              // writing to a customer is composing, not chatting in bursts.
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                void send();
              }
            }}
            rows={5}
            placeholder="Write a message…"
            className="w-full resize-none rounded-xl border border-zinc-200 px-3 py-2.5 text-sm outline-none focus:border-brand-torch"
          />
          <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
            Lands in their profile under Messages, and pushes a notification if they have
            notifications on. They can reply from there.
          </p>
        </div>

        <div className="flex justify-end gap-2 border-t bg-zinc-50 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-sm font-semibold text-zinc-600 hover:text-zinc-900"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void send()}
            disabled={!body.trim() || sending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-carbon px-3.5 py-2 text-sm font-bold text-white transition-colors hover:bg-brand-torch disabled:opacity-40"
          >
            {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
