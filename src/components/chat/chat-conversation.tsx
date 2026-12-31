"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatUiStore } from "@/stores/chat-ui-store";

export type ChatMsg = {
  id: string;
  sender: string;
  body: string;
  createdAt: string;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  attachmentName?: string | null;
};

const POLL_MS = 6000;
const ENGAGED_KEY = "amp-chat-engaged";

/**
 * The conversation itself — transcript + composer + the poll/send plumbing.
 * Shared VERBATIM by the floating widget (compact) and the full-page
 * /account/messages view (full) so the two can never drift apart; only the
 * frame around them differs. Polls only while `active` AND the tab is visible,
 * so a closed widget or a hidden tab never holds Neon awake (cost discipline).
 */
export function ChatConversation({
  active = true,
  claimPanelOpen = false,
  className,
}: {
  active?: boolean;
  /** When true (the full-page /account/messages view), mark the shared chat
   *  panel as open while mounted so the bottom-anchored PWA prompts step aside
   *  and never cover the composer. The floating widget manages this flag itself. */
  claimPanelOpen?: boolean;
  className?: string;
}) {
  const setPanelOpen = useChatUiStore((s) => s.setOpen);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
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
        const data = (await res.json()) as { publicId: string; messages: ChatMsg[] };
        setMessages(data.messages);
        setHasThread(Boolean(data.publicId));
        if (data.publicId) {
          try {
            localStorage.setItem(ENGAGED_KEY, "1");
          } catch {
            /* storage unavailable */
          }
        }
      }
    } catch {
      /* offline — try again next tick */
    }
  }, []);

  useEffect(() => {
    if (!active) return;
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
  }, [active, poll]);

  // Full-page view: hold the shared panel-open flag so the bottom PWA prompts
  // get out of the way of the composer. Release it on unmount.
  useEffect(() => {
    if (!claimPanelOpen) return;
    setPanelOpen(true);
    return () => setPanelOpen(false);
  }, [claimPanelOpen, setPanelOpen]);

  // Smooth-scroll the transcript (the ONLY scroll surface) to the newest
  // message. Falls back to an instant jump under reduced-motion.
  const scrollToBottom = useCallback((smooth = true) => {
    const el = scrollRef.current;
    if (!el) return;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth && !reduce ? "smooth" : "auto" });
  }, []);

  // Pin to newest on every transcript change (new message, poll reconcile).
  useEffect(() => {
    scrollToBottom(true);
  }, [messages, scrollToBottom]);

  // Jump to the latest when the conversation (re)opens.
  useEffect(() => {
    if (active) scrollToBottom(false);
  }, [active, scrollToBottom]);

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    const optimistic: ChatMsg = {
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

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
      {/* Transcript */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] bg-[radial-gradient(120%_80%_at_50%_0%,rgba(12,15,20,0.03),transparent_60%)] p-3.5 dark:bg-[radial-gradient(120%_80%_at_50%_0%,rgba(255,255,255,0.025),transparent_60%)]"
      >
        {messages.length === 0 ? (
          <div className="flex flex-col items-center px-3 py-8 text-center">
            <span className="mb-3 grid size-12 place-items-center rounded-2xl bg-primary/12 text-primary ring-1 ring-primary/20">
              <MessageCircle className="size-6" />
            </span>
            <p className="text-sm font-medium text-[var(--c-ink)]">How can we help?</p>
            <p className="mt-1 max-w-[16rem] text-xs leading-relaxed text-[var(--c-ink-2)] dark:text-white/55">
              Ask us anything — fitment, availability, shipping. We&apos;ll get right back to you.
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                "max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed",
                m.sender === "CUSTOMER"
                  ? "ml-auto rounded-br-md bg-[linear-gradient(180deg,hsl(var(--primary)),hsl(350_84%_42%))] text-primary-foreground shadow-[0_8px_20px_-10px_hsl(var(--primary))]"
                  : m.sender === "SYSTEM"
                    ? "mx-auto bg-[var(--c-fill)] text-xs text-[var(--c-ink-3)] dark:bg-white/5 dark:text-white/50"
                    : "mr-auto rounded-bl-md bg-[var(--c-fill)] text-[var(--c-ink)] ring-1 ring-inset ring-[color:var(--c-line)] dark:bg-white/[0.06] dark:text-white dark:ring-white/10",
              )}
            >
              {m.attachmentUrl ? (
                <a href={m.attachmentUrl} target="_blank" rel="noopener noreferrer" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={m.attachmentUrl}
                    alt={m.attachmentName ?? "Attachment"}
                    className="mb-1 max-h-72 w-full rounded-lg border border-[color:var(--c-line)] object-contain"
                    loading="lazy"
                  />
                </a>
              ) : null}
              {m.body?.trim() ? <span className="whitespace-pre-wrap">{m.body}</span> : null}
            </div>
          ))
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-[color:var(--c-line-2)] bg-[var(--c-bg-2)] p-3 dark:border-white/8 dark:bg-[#0b0d11]">
        {!hasThread ? (
          <input
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email (optional, so we can follow up)"
            className="mb-2 w-full rounded-xl border border-[color:var(--c-line)] bg-[var(--c-fill)] px-3 py-2 text-sm text-[var(--c-ink)] placeholder:text-[var(--c-ink-3)] outline-none transition-colors focus:border-primary/60 dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-white/35"
          />
        ) : null}
        <div className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onFocus={() => {
              // When the mobile keyboard opens the panel resizes; keep the
              // latest message in view. Delay a frame so the viewport settles.
              setTimeout(() => scrollToBottom(true), 250);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            rows={1}
            placeholder="Type a message…"
            className="max-h-24 min-h-[2.5rem] flex-1 resize-none rounded-xl border border-[color:var(--c-line)] bg-[var(--c-fill)] px-3 py-2 text-sm text-[var(--c-ink)] placeholder:text-[var(--c-ink-3)] outline-none transition-colors focus:border-primary/60 dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-white/35"
          />
          <button
            type="button"
            onClick={() => void send()}
            disabled={sending || !draft.trim()}
            aria-label="Send message"
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(180deg,hsl(var(--primary)),hsl(350_84%_42%))] text-primary-foreground shadow-[0_10px_24px_-14px_hsl(var(--primary))] transition-transform duration-150 ease-smooth hover:-translate-y-px active:scale-95 disabled:opacity-50"
          >
            <Send className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
