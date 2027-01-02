"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Paperclip, Check, FileText, Loader2, Ban } from "lucide-react";
import { cn } from "@/lib/utils";
import { MessageBody, reviewCardToken, type EngageKind } from "./message-body";
import { ChatReviewCard } from "./review-card";
import { useChatUiStore } from "@/stores/chat-ui-store";

export type ChatMsg = {
  id: string;
  sender: string;
  body: string;
  createdAt: string;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  attachmentName?: string | null;
  deliveredAt?: string | null;
  readAt?: string | null;
  editedAt?: string | null;
  deleted?: boolean;
  pending?: boolean;
};

const NTFY_ORIGIN = "https://ntfy.sh";
// With the ntfy EventSource wired, the DB is only hit on a real change; these
// are safety nets for a dropped stream / a browser without EventSource.
const SAFETY_POLL_MS = 30_000;
const DISCOVER_POLL_MS = 6_000; // faster until a thread (and its topic) exists
const ENGAGED_KEY = "amp-chat-engaged";
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

/**
 * Tell the owner the customer copied something out of (or opened a link in) a
 * shop message — their inbox recolors that bubble. Once per message+kind per
 * page load; the server keeps only the first stamp anyway. keepalive so a link
 * tap that navigates away still delivers the ping.
 */
const reportedEngage = new Set<string>();
function reportEngage(messageId: string, kind: EngageKind) {
  const key = `${messageId}:${kind}`;
  if (reportedEngage.has(key) || messageId.startsWith("tmp")) return;
  reportedEngage.add(key);
  void fetch("/api/chat/engage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messageId, kind }),
    keepalive: true,
  }).catch(() => reportedEngage.delete(key));
}

/**
 * The conversation itself — transcript + composer + the realtime/send plumbing.
 * Shared VERBATIM by the floating widget and the full-page /account/messages
 * view. Realtime: the poll response hands out an ntfy topic; we hold ONE
 * EventSource to it and only ask the server for messages when a ping lands, so
 * an idle tab never wakes Neon (cost discipline). A slow safety poll covers a
 * dropped stream.
 */
export function ChatConversation({
  active = true,
  claimPanelOpen = false,
  className,
}: {
  active?: boolean;
  claimPanelOpen?: boolean;
  className?: string;
}) {
  const setPanelOpen = useChatUiStore((s) => s.setOpen);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [hasThread, setHasThread] = useState(false);
  const signalTopic = useRef<string | null>(null);
  const [topicReady, setTopicReady] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const poll = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/poll", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          publicId: string;
          messages: ChatMsg[];
          signalTopic: string | null;
        };
        setMessages(data.messages);
        setHasThread(Boolean(data.publicId));
        if (data.signalTopic && data.signalTopic !== signalTopic.current) {
          signalTopic.current = data.signalTopic;
          setTopicReady(data.signalTopic);
        }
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

  // Realtime: one EventSource to the thread's ntfy topic (once known) + a slow
  // safety poll + re-poll on focus. Until a topic exists we poll a bit faster so
  // a first reply is caught.
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    void poll();

    const hasEventSource = typeof EventSource !== "undefined";
    let es: EventSource | null = null;
    if (topicReady && hasEventSource) {
      try {
        es = new EventSource(`${NTFY_ORIGIN}/${encodeURIComponent(topicReady)}/sse`);
        es.onmessage = () => {
          if (!cancelled && document.visibilityState === "visible") void poll();
        };
      } catch {
        es = null;
      }
    }

    const intervalMs = topicReady && es ? SAFETY_POLL_MS : DISCOVER_POLL_MS;
    const interval = setInterval(() => {
      if (!cancelled && document.visibilityState === "visible") void poll();
    }, intervalMs);

    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      es?.close();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [active, poll, topicReady]);

  useEffect(() => {
    if (!claimPanelOpen) return;
    setPanelOpen(true);
    return () => setPanelOpen(false);
  }, [claimPanelOpen, setPanelOpen]);

  const scrollToBottom = useCallback((smooth = true) => {
    const el = scrollRef.current;
    if (!el) return;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth && !reduce ? "smooth" : "auto" });
  }, []);

  useEffect(() => {
    scrollToBottom(true);
  }, [messages, scrollToBottom]);

  useEffect(() => {
    if (active) scrollToBottom(false);
  }, [active, scrollToBottom]);

  const sendMessage = useCallback(
    async (payload: { body?: string; attachmentUrl?: string; attachmentType?: string; attachmentName?: string }) => {
      const body = (payload.body ?? "").trim();
      if (!body && !payload.attachmentUrl) return;
      setSending(true);
      const optimistic: ChatMsg = {
        id: `tmp-${Date.now()}`,
        sender: "CUSTOMER",
        body,
        createdAt: new Date().toISOString(),
        attachmentUrl: payload.attachmentUrl ?? null,
        attachmentType: payload.attachmentType ?? null,
        attachmentName: payload.attachmentName ?? null,
        pending: true,
      };
      setMessages((m) => [...m, optimistic]);
      try {
        await fetch("/api/chat/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            body: body || undefined,
            email: email.trim() || undefined,
            attachmentUrl: payload.attachmentUrl,
            attachmentType: payload.attachmentType,
            attachmentName: payload.attachmentName,
          }),
        });
        await poll();
      } catch {
        /* leave the optimistic message; next poll reconciles */
      } finally {
        setSending(false);
      }
    },
    [email, poll],
  );

  function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setDraft("");
    void sendMessage({ body });
  }

  async function onPickFile(file: File) {
    setUploadError(null);
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError("File is larger than 8MB");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/chat/upload", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; type?: string; name?: string; error?: string };
      if (!res.ok || !data.ok || !data.url) {
        setUploadError(data.error ?? "Upload failed");
        return;
      }
      await sendMessage({
        body: draft.trim() || undefined,
        attachmentUrl: data.url,
        attachmentType: data.type,
        attachmentName: data.name,
      });
      setDraft("");
    } catch {
      setUploadError("Upload failed — try again");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
      {/* Transcript — scrollbar hidden (still scrolls) for a clean app feel. */}
      <div
        ref={scrollRef}
        className="scrollbar-none min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] bg-[radial-gradient(120%_80%_at_50%_0%,rgba(12,15,20,0.03),transparent_60%)] p-3.5 dark:bg-[radial-gradient(120%_80%_at_50%_0%,rgba(255,255,255,0.025),transparent_60%)]"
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
          messages.map((m) => {
            const mine = m.sender === "CUSTOMER";
            const isImage = (m.attachmentType ?? "").startsWith("image/") && m.attachmentUrl;
            const reviewToken = !m.deleted ? reviewCardToken(m.body) : null;
            if (reviewToken) {
              // The post-payment rating card: its own card, not a grey system line.
              return (
                <div
                  key={m.id}
                  className="mr-auto overflow-hidden rounded-2xl rounded-bl-md bg-[var(--c-fill)] text-sm text-[var(--c-ink)] ring-1 ring-inset ring-[color:var(--c-line)] dark:bg-white/[0.06] dark:text-white dark:ring-white/10"
                >
                  <ChatReviewCard token={reviewToken} />
                </div>
              );
            }
            return (
              <div
                key={m.id}
                className={cn(
                  "max-w-[85%] rounded-2xl text-sm leading-relaxed",
                  // Image messages (invoice, receipt, photos) fill the bubble edge to
                  // edge instead of sitting inside a padded frame.
                  isImage && !m.deleted ? "w-[85%] overflow-hidden p-0 sm:w-72" : "px-3 py-2",
                  mine
                    ? "ml-auto rounded-br-md bg-[linear-gradient(180deg,hsl(var(--primary)),hsl(350_84%_42%))] text-primary-foreground shadow-[0_8px_20px_-10px_hsl(var(--primary))]"
                    : // Automatic messages (invoice, payment details, receipt) come from
                      // the shop, so they read exactly like a message from the team.
                      "mr-auto rounded-bl-md bg-[var(--c-fill)] text-[var(--c-ink)] ring-1 ring-inset ring-[color:var(--c-line)] dark:bg-white/[0.06] dark:text-white dark:ring-white/10",
                )}
              >
                {m.deleted ? (
                  <span className="flex items-center gap-1.5 italic opacity-70">
                    <Ban className="size-3.5" /> message removed
                  </span>
                ) : (
                  <>
                    {isImage ? (
                      <a href={m.attachmentUrl!} target="_blank" rel="noopener noreferrer" className="block bg-white">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={m.attachmentUrl!}
                          alt={m.attachmentName ?? "Attachment"}
                          className="block h-auto w-full"
                          loading="lazy"
                        />
                      </a>
                    ) : m.attachmentUrl ? (
                      <a
                        href={m.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                          "mb-1 flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium underline-offset-2 hover:underline",
                          mine ? "bg-white/15" : "bg-black/5 dark:bg-white/10",
                        )}
                      >
                        <FileText className="size-4 shrink-0" />
                        <span className="truncate">{m.attachmentName ?? "Attachment"}</span>
                      </a>
                    ) : null}
                    {m.body?.trim() ? (
                      <span
                        className={cn("block whitespace-pre-wrap break-words", isImage && "px-3 pt-2")}
                        // A manual long-press/drag copy out of a shop message counts
                        // too, not just the copy chips.
                        onCopy={mine ? undefined : () => reportEngage(m.id, "copy")}
                      >
                        <MessageBody body={m.body} onEngage={mine ? undefined : (k) => reportEngage(m.id, k)} />
                      </span>
                    ) : null}
                    <span
                      className={cn(
                        "mt-0.5 flex items-center justify-end gap-1 text-[10px]",
                        isImage && (mine || m.editedAt ? "px-3 pb-1.5" : "hidden"),
                        mine ? "text-primary-foreground/70" : "text-[var(--c-ink-3)]",
                      )}
                    >
                      {m.editedAt ? <span className="italic">edited</span> : null}
                      {/* Customer sees a single tick = "we have it" (matches WHAM). */}
                      {mine ? (
                        m.pending ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Check className="size-3" />
                        )
                      ) : null}
                    </span>
                  </>
                )}
              </div>
            );
          })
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
        {uploadError ? (
          <p className="mb-2 text-xs font-medium text-destructive">{uploadError}</p>
        ) : null}
        <div className="flex items-end gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onPickFile(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading || sending}
            aria-label="Attach an image or file"
            className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[color:var(--c-line)] text-[var(--c-ink-2)] transition-colors hover:bg-[var(--c-fill)] disabled:opacity-50 dark:border-white/12 dark:text-white/70"
          >
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />}
          </button>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onFocus={() => {
              setTimeout(() => scrollToBottom(true), 250);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder="Type a message…"
            className="scrollbar-none max-h-24 min-h-[2.5rem] flex-1 resize-none overflow-y-auto rounded-xl border border-[color:var(--c-line)] bg-[var(--c-fill)] px-3 py-2 text-sm text-[var(--c-ink)] placeholder:text-[var(--c-ink-3)] outline-none transition-colors focus:border-primary/60 dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-white/35"
          />
          <button
            type="button"
            onClick={() => send()}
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
