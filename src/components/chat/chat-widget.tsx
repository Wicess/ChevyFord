"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion, useMotionValue } from "framer-motion";
import { MessageCircle, X, Send, Maximize2, Minimize2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { StaffOnlineLabel } from "./presence";
import { ChatInstallButton } from "./chat-install-button";
import { useChatUiStore } from "@/stores/chat-ui-store";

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
const LAUNCHER_POS_KEY = "amp-chat-launcher-pos";
// Set once the visitor is known to have a chat thread; gates the auto-open
// unread probe so first-time visitors never hit the DB on load.
const ENGAGED_KEY = "amp-chat-engaged";

export function ChatWidget() {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [hasThread, setHasThread] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Draggable launcher: offset from its default bottom-right anchor, persisted.
  const dragBoundsRef = useRef<HTMLDivElement>(null);
  const launcherX = useMotionValue(0);
  const launcherY = useMotionValue(0);
  const didDrag = useRef(false);

  // Restore the launcher's last position, clamped so it can't start off-screen.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LAUNCHER_POS_KEY);
      if (!raw) return;
      const p = JSON.parse(raw) as { x?: number; y?: number };
      const minX = -(window.innerWidth - 80); // can move left to the edge
      const minY = -(window.innerHeight - 120); // can move up to the top
      launcherX.set(Math.min(0, Math.max(minX, p.x ?? 0)));
      launcherY.set(Math.min(0, Math.max(minY, p.y ?? 0)));
    } catch {
      /* ignore bad/stored JSON */
    }
  }, [launcherX, launcherY]);

  const poll = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/poll", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { publicId: string; messages: Msg[] };
        setMessages(data.messages);
        setHasThread(Boolean(data.publicId));
        // Remember they have a thread so future visits run the unread probe.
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

  // Poll ONLY while the panel is open and the tab is visible. Closing the panel
  // or hiding the tab stops the timer so we never hold Neon awake in the
  // background (cost discipline — the #1 Neon spend lever).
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

  // Deep-link: ?openchat=1 (order-success redirect, payment-detail CTAs, push
  // notifications) pops the panel open, then strips the param so a refresh
  // doesn't re-open it. Keyed on pathname so it also fires on client-side
  // navigation (the widget lives in the layout and never remounts), e.g. the
  // checkout → /orders/[number]?openchat=1 hand-off.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("openchat") !== "1") return;
    setOpen(true);
    params.delete("openchat");
    const qs = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash);
  }, [pathname]);

  // Auto-open for a returning visitor whose owner reply is waiting. Gated to
  // visitors already known to have a thread (the "engaged" marker, set once the
  // panel has seen their thread) so first-time visitors never wake Neon. One
  // non-mutating probe on mount + whenever the tab regains focus; it does not
  // mark anything read — opening the panel (which polls) does that.
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    const checkUnread = async () => {
      if (cancelled || open) return;
      try {
        if (localStorage.getItem(ENGAGED_KEY) !== "1") return;
      } catch {
        return;
      }
      try {
        const res = await fetch("/api/chat/unread", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { unread?: number };
        if (!cancelled && (data.unread ?? 0) > 0) setOpen(true);
      } catch {
        /* offline — skip */
      }
    };
    void checkUnread();
    const onVisible = () => {
      if (document.visibilityState === "visible") void checkUnread();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [open]);

  // Close expand when the panel closes; Escape closes.
  useEffect(() => {
    if (!open) setExpanded(false);
  }, [open]);

  // Mirror open state to the shared store so the bottom-anchored PWA prompts
  // step aside while the chat panel is open (they'd cover the message box).
  useEffect(() => {
    useChatUiStore.getState().setOpen(open);
    return () => useChatUiStore.getState().setOpen(false);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  // Lock the page behind the full-screen chat.
  useEffect(() => {
    if (!expanded) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [expanded]);

  // Keep the transcript pinned to the newest message.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, open, expanded]);

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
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

  if (pathname.startsWith("/admin")) return null;

  return (
    <>
      {/* ───────── Panel ───────── */}
      <AnimatePresence>
        {open && (
          <div
            className={
              expanded
                ? "fixed inset-0 z-[60] flex justify-center bg-black/55 backdrop-blur-sm sm:p-4"
                : "chat-glow pointer-events-none fixed inset-x-3 bottom-[5.5rem] z-50 rounded-3xl sm:inset-x-auto sm:right-5 sm:w-[360px] lg:bottom-[5.5rem]"
            }
            onClick={expanded ? (e) => e.target === e.currentTarget && setExpanded(false) : undefined}
          >
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              role="dialog"
              aria-label="Chat with AMP Direct"
              className={
                expanded
                  ? "pointer-events-auto flex h-full w-full flex-col overflow-hidden bg-[var(--c-panel)] text-[var(--c-ink)] sm:max-w-2xl sm:rounded-3xl sm:border sm:border-[color:var(--c-line)] sm:shadow-[0_30px_80px_-20px_rgba(0,0,0,0.22)] dark:text-white dark:sm:shadow-[0_30px_80px_-20px_rgba(0,0,0,0.85)]"
                  : "pointer-events-auto flex h-[440px] w-full flex-col overflow-hidden rounded-3xl border border-[color:var(--c-line)] bg-[var(--c-panel)] text-[var(--c-ink)] shadow-[0_30px_70px_-20px_rgba(0,0,0,0.18)] dark:text-white dark:shadow-[0_30px_70px_-20px_rgba(0,0,0,0.75)] sm:h-[470px]"
              }
            >
              {/* Header */}
              <div
                className="flex shrink-0 items-center justify-between gap-2 border-b border-[color:var(--c-line-2)] bg-[var(--c-bg-2)] px-3.5 py-3 dark:border-white/8 dark:bg-[#0b0d11]"
                style={expanded ? { paddingTop: "max(0.75rem, env(safe-area-inset-top))" } : undefined}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className="relative grid size-10 shrink-0 place-items-center">
                    <Image
                      src="/brand/amp-shield.webp"
                      alt="AMP Direct"
                      fill
                      sizes="40px"
                      className="object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-bold uppercase leading-tight tracking-tight text-[var(--c-ink)]">
                      AMP Direct
                    </p>
                    <StaffOnlineLabel className="text-[11px] text-[var(--c-ink-2)] dark:text-white/55" />
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <ChatInstallButton />
                  <button
                    type="button"
                    onClick={() => setExpanded((v) => !v)}
                    aria-label={expanded ? "Shrink chat" : "Expand chat"}
                    title={expanded ? "Shrink" : "Full screen"}
                    className="grid size-8 place-items-center rounded-full text-[var(--c-ink-3)] transition-all duration-150 hover:bg-[var(--c-fill-2)] hover:text-[var(--c-ink)] active:scale-95 dark:text-white/55 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    {expanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close chat"
                    className="grid size-8 place-items-center rounded-full text-[var(--c-ink-3)] transition-all duration-150 hover:bg-[var(--c-fill-2)] hover:text-[var(--c-ink)] active:scale-95 dark:text-white/55 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              </div>

              {/* Transcript */}
              <div
                ref={scrollRef}
                className="flex-1 space-y-2.5 overflow-y-auto bg-[radial-gradient(120%_80%_at_50%_0%,rgba(12,15,20,0.03),transparent_60%)] p-3.5 dark:bg-[radial-gradient(120%_80%_at_50%_0%,rgba(255,255,255,0.025),transparent_60%)]"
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
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Drag bounds — full viewport (minus a small margin); never intercepts input. */}
      <div ref={dragBoundsRef} aria-hidden className="pointer-events-none fixed inset-2 -z-10" />

      {/* ───────── Launcher (drag to reposition) ───────── */}
      <motion.button
        type="button"
        aria-label={open ? "Close chat" : "Chat with us"}
        onClick={() => {
          // Ignore the click that ends a drag; only a real tap toggles the panel.
          if (didDrag.current) {
            didDrag.current = false;
            return;
          }
          setOpen((o) => !o);
        }}
        drag
        dragMomentum={false}
        dragElastic={0.1}
        dragConstraints={dragBoundsRef}
        onPointerDown={() => {
          didDrag.current = false;
        }}
        onDragStart={() => {
          didDrag.current = true;
        }}
        onDragEnd={() => {
          try {
            localStorage.setItem(
              LAUNCHER_POS_KEY,
              JSON.stringify({ x: launcherX.get(), y: launcherY.get() }),
            );
          } catch {
            /* storage unavailable — position just won't persist */
          }
        }}
        style={{ x: launcherX, y: launcherY, touchAction: "none" }}
        initial={reduce ? false : { scale: 0, opacity: 0 }}
        animate={{ scale: open ? 0 : 1, opacity: open ? 0 : 1 }}
        transition={{ delay: open ? 0 : 0.6, type: "spring", stiffness: 320, damping: 18 }}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.92 }}
        whileDrag={{ scale: 1.05 }}
        className="chat-glow chat-glow-strong fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-50 grid size-14 cursor-grab touch-none place-items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-primary/30 active:cursor-grabbing lg:bottom-5"
      >
        {!reduce &&
          [0, 1.2].map((d) => (
            <span
              key={d}
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-full bg-primary/40 motion-safe:animate-pulse-ring"
              style={{ animationDelay: `${d}s` }}
            />
          ))}
        <span className="relative z-10 grid size-full place-items-center rounded-full bg-[#0b0d11] text-primary shadow-[0_10px_28px_rgba(0,0,0,0.5)] transition-colors duration-200 hover:text-white">
          <MessageCircle className="size-6" />
        </span>
      </motion.button>
    </>
  );
}
