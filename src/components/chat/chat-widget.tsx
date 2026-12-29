"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { MessageCircle, X, Send } from "lucide-react";
import { cn } from "@/lib/utils";

type Msg = {
  id: string;
  sender: string;
  body: string;
  createdAt: string;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  attachmentName?: string | null;
};

const POLL_MS = 6000;

export function ChatWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [hasThread, setHasThread] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const poll = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/poll", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { publicId: string; messages: Msg[] };
        setMessages(data.messages);
        setHasThread(Boolean(data.publicId));
      }
    } catch {
      /* offline — try again next tick */
    }
  }, []);

  // Poll ONLY while the panel is open and the tab is visible. Closing the panel
  // or hiding the tab stops the timer so we never hold Neon awake in the
  // background (cost discipline).
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const tick = async () => {
      if (cancelled) return;
      if (document.visibilityState === "visible") await poll();
      if (!cancelled) timer.current = setTimeout(tick, POLL_MS);
    };
    void tick();

    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [open, poll]);

  // Keep the transcript pinned to the newest message.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, open]);

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    // Optimistic append.
    const optimistic: Msg = {
      id: `tmp-${Date.now()}`,
      sender: "CUSTOMER",
      body,
      createdAt: new Date().toISOString(),
    };
    setMessages((m) => [...m, optimistic]);
    setDraft("");
    try {
      await fetch("/api/chat/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, email: email.trim() || undefined }),
      });
      await poll();
    } catch {
      /* leave the optimistic message; next poll reconciles */
    } finally {
      setSending(false);
    }
  }

  // Never show on the admin back-office.
  if (pathname.startsWith("/admin")) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close chat" : "Chat with us"}
        className={cn(
          // Sits above the mobile bottom tab bar (h-14 + safe area); drops to the corner on lg where the bar is hidden.
          "fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg transition-transform duration-150 ease-smooth hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:bottom-4",
          open && "scale-0 opacity-0",
        )}
      >
        <MessageCircle className="h-6 w-6" />
      </button>

      <div
        role="dialog"
        aria-label="Customer support chat"
        className={cn(
          "fixed bottom-0 right-0 z-50 flex h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl border bg-card shadow-2xl transition-all duration-200 ease-smooth sm:bottom-4 sm:right-4 sm:h-[32rem] sm:w-[22rem] sm:rounded-2xl",
          open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
        )}
      >
        <header className="flex items-center justify-between border-b bg-brand-ink px-4 py-3 text-brand-silver">
          <div>
            <p className="font-display text-sm uppercase tracking-wide">AMP Direct</p>
            <p className="text-[11px] text-brand-silver/70">We usually reply fast.</p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close chat"
            className="rounded-md p-1 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto p-3">
          {messages.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              Ask us anything — fitment, availability, shipping. We&apos;ll get right back to you.
            </p>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={cn(
                  "max-w-[85%] rounded-2xl px-3 py-2 text-sm",
                  m.sender === "CUSTOMER"
                    ? "ml-auto rounded-br-sm bg-accent text-accent-foreground"
                    : m.sender === "SYSTEM"
                      ? "mx-auto bg-muted text-xs text-muted-foreground"
                      : "rounded-bl-sm bg-muted",
                )}
              >
                {m.attachmentUrl ? (
                  <a
                    href={m.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={m.attachmentUrl}
                      alt={m.attachmentName ?? "Attachment"}
                      className="mb-1 max-h-72 w-full rounded-lg border border-border object-contain"
                      loading="lazy"
                    />
                  </a>
                ) : null}
                {m.body?.trim() ? <span className="whitespace-pre-wrap">{m.body}</span> : null}
              </div>
            ))
          )}
        </div>

        <div className="border-t p-3">
          {!hasThread ? (
            <input
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email (optional, so we can follow up)"
              className="mb-2 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          ) : null}
          <div className="flex items-end gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              placeholder="Type a message…"
              className="max-h-24 min-h-[2.5rem] flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <button
              type="button"
              onClick={() => void send()}
              disabled={sending || !draft.trim()}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground transition-transform duration-150 ease-smooth active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
