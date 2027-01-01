"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Search, Send, User, X } from "lucide-react";

/**
 * Start (or continue) a conversation with any customer who has a profile —
 * without waiting for them to write first.
 *
 * Recipients come from the Customer directory, so anyone who has ordered or
 * ever contacted the shop is reachable. People who already have a thread are
 * labelled as such and open the SAME conversation rather than a second one:
 * two parallel threads with one customer is the failure this whole feature
 * exists to avoid.
 */

type Recipient = {
  email: string;
  name: string | null;
  phone: string | null;
  orderCount: number;
  totalSpentCents: number;
  lastOrderAt: string | null;
  threadId: string | null;
  publicId: string | null;
};

const money = (c: number) => `$${(c / 100).toFixed(0)}`;

export function NewMessageDialog({
  onClose,
  onSent,
}: {
  onClose: () => void;
  onSent: (threadId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState<Recipient | null>(null);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Debounced search — typing a name shouldn't fire a query per keystroke.
  useEffect(() => {
    let cancelled = false;
    const id = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/admin/chat/recipients${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`,
          { cache: "no-store" },
        );
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled) setRecipients(data.recipients ?? []);
      } catch {
        /* transient */
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, query ? 250 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [query]);

  useEffect(() => {
    if (picked) bodyRef.current?.focus();
    else searchRef.current?.focus();
  }, [picked]);

  const send = async () => {
    const text = body.trim();
    if (!text || !picked || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/chat/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: picked.email, body: text }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error ?? "Send failed");
      onSent(data.threadId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Send failed");
      setSending(false);
    }
  };

  const label = useMemo(
    () => (picked ? picked.name || picked.email : ""),
    [picked],
  );

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-end bg-black/40 p-0 sm:place-items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="New message"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[85vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:h-[560px] sm:max-w-md sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-zinc-900">
              {picked ? `Message ${label}` : "New message"}
            </p>
            <p className="truncate text-[11px] text-zinc-500">
              {picked
                ? picked.threadId
                  ? `Continues their existing conversation${picked.publicId ? ` · ${picked.publicId}` : ""}`
                  : "Starts a new conversation"
                : "Pick a customer — they don't need to message you first"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-lg text-zinc-400 hover:bg-zinc-100"
          >
            <X className="size-4" />
          </button>
        </div>

        {!picked ? (
          <>
            <div className="border-b p-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name, email or phone…"
                  className="h-11 w-full rounded-xl border border-zinc-200 pl-9 pr-3 text-[16px] outline-none focus:border-brand-torch sm:h-10 sm:text-sm"
                />
              </div>
            </div>
            <div className="flex-1 divide-y overflow-y-auto">
              {loading && recipients.length === 0 ? (
                <p className="py-10 text-center text-xs text-zinc-400">
                  <Loader2 className="mx-auto size-4 animate-spin" />
                </p>
              ) : recipients.length === 0 ? (
                <p className="px-4 py-10 text-center text-xs text-zinc-400">
                  No customers match that.
                </p>
              ) : (
                recipients.map((r) => (
                  <button
                    key={r.email}
                    type="button"
                    onClick={() => setPicked(r)}
                    className="flex w-full items-center gap-2.5 px-4 py-3 text-left transition-colors hover:bg-zinc-50"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-500">
                      <User className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-zinc-900">
                        {r.name || r.email}
                      </span>
                      <span className="block truncate text-[11px] text-zinc-500">
                        {r.email}
                        {r.orderCount > 0
                          ? ` · ${r.orderCount} order${r.orderCount > 1 ? "s" : ""} · ${money(r.totalSpentCents)}`
                          : ""}
                      </span>
                    </span>
                    {r.threadId && (
                      <span className="shrink-0 rounded-full bg-brand-torch/10 px-2 py-0.5 text-[10px] font-bold text-brand-torch">
                        chatting
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4">
              <button
                type="button"
                onClick={() => setPicked(null)}
                className="mb-3 text-[11px] font-semibold text-brand-torch hover:underline"
              >
                ← Choose someone else
              </button>
              <textarea
                ref={bodyRef}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                onKeyDown={(e) => {
                  // Ctrl/Cmd+Enter sends. Plain Enter is a newline: writing TO a
                  // customer is composing, not chatting in bursts.
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    void send();
                  }
                }}
                rows={6}
                placeholder={`Write to ${label}…`}
                className="w-full resize-none rounded-xl border border-zinc-200 px-3 py-2.5 text-[16px] outline-none focus:border-brand-torch sm:text-sm"
              />
              <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
                Lands in their profile under Messages, and pushes a notification if they have
                notifications on. They can reply straight from there.
              </p>
              {error && <p className="mt-2 text-[11px] text-rose-600">{error}</p>}
            </div>
            <div className="flex justify-end gap-2 border-t bg-zinc-50 px-4 py-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3 py-2.5 text-sm font-semibold text-zinc-600 hover:text-zinc-900"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void send()}
                disabled={!body.trim() || sending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-carbon px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-torch disabled:opacity-40"
              >
                {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                Send
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
