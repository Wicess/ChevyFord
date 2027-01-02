"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion, useMotionValue } from "framer-motion";
import { MessageCircle, X, Maximize2 } from "lucide-react";
import { StaffOnlineLabel } from "./presence";
import { ChatInstallButton } from "./chat-install-button";
import { ChatConversation } from "./chat-conversation";
import { useChatUiStore } from "@/stores/chat-ui-store";

const LAUNCHER_POS_KEY = "amp-chat-launcher-pos";
// Set once the visitor is known to have a chat thread; gates the auto-open
// unread probe so first-time visitors never hit the DB on load.
const ENGAGED_KEY = "amp-chat-engaged";
// The thread's ntfy signal topic, remembered so a returning visitor's closed
// widget can listen for new owner messages without asking the server first.
const TOPIC_KEY = "amp-chat-topic";
const NTFY_ORIGIN = "https://ntfy.sh";
// Pages where a chat popping open would get in the way of paying. The badge
// still counts up there; the panel opens once they leave.
const NO_AUTO_OPEN = ["/checkout"];
// The full-page version of this chat, inside the customer's account.
const FULL_CHAT_PATH = "/account/messages";

export function ChatWidget() {
  const pathname = usePathname();
  const router = useRouter();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  // Owner messages the customer hasn't seen yet — drives the launcher badge.
  const [unread, setUnread] = useState(0);
  const [topic, setTopic] = useState<string | null>(null);
  const noAutoOpen = NO_AUTO_OPEN.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  // Mobile keyboard handling. On phones the soft keyboard shrinks the visual
  // viewport without moving fixed elements, so without this the composer hides
  // behind the keyboard. We track the keyboard inset + visible height and feed
  // them to the panel so it floats just above the keyboard and the transcript
  // (not the page) stays the scroll surface. Desktop (≥640px) keeps its fixed
  // sizing — the effect no-ops there.
  // null on desktop (use the fixed Tailwind sizing); numbers on mobile.
  const [panelBottom, setPanelBottom] = useState<number | null>(null);
  const [panelMaxH, setPanelMaxH] = useState<number | null>(null);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const vvp = window.visualViewport;
    if (!vvp) return;
    const TOP_GAP = 12; // breathing room below the status bar / URL chrome
    const isMobile = () => window.matchMedia("(max-width: 639px)").matches;
    const update = () => {
      if (!isMobile()) {
        setPanelBottom(null);
        setPanelMaxH(null);
        return;
      }
      // How much of the layout viewport the keyboard covers from the bottom.
      const kbInset = Math.max(0, window.innerHeight - vvp.height - vvp.offsetTop);
      // Default resting offset is 5.5rem (88px); lift above the keyboard when open.
      const bottom = kbInset > 0 ? kbInset + 8 : 88;
      const maxH = Math.max(240, window.innerHeight - bottom - TOP_GAP);
      setPanelBottom(kbInset > 0 ? bottom : null);
      setPanelMaxH(maxH);
    };
    update();
    vvp.addEventListener("resize", update);
    vvp.addEventListener("scroll", update);
    return () => {
      vvp.removeEventListener("resize", update);
      vvp.removeEventListener("scroll", update);
    };
  }, [open]);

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

  // In-page CTAs (e.g. the payment card's "Message us in the chat") open the
  // panel by dispatching `amp:open-chat` — the widget owns its open state.
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("amp:open-chat", onOpen);
    return () => window.removeEventListener("amp:open-chat", onOpen);
  }, []);

  // Unread probe: one non-mutating read (it never marks anything read — the
  // open panel's poll does that). Gated to visitors known to have a thread (the
  // "engaged" marker, set by the conversation and at checkout) so first-time
  // visitors never wake Neon. Runs on mount, when the tab regains focus, and
  // when the ntfy signal below says the owner did something.
  const probeUnread = useCallback(async () => {
    try {
      if (localStorage.getItem(ENGAGED_KEY) !== "1") return;
    } catch {
      return;
    }
    try {
      const res = await fetch("/api/chat/unread", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { unread?: number; signalTopic?: string | null };
      setUnread(data.unread ?? 0);
      if (data.signalTopic) {
        setTopic(data.signalTopic);
        try {
          localStorage.setItem(TOPIC_KEY, data.signalTopic);
        } catch {
          /* storage unavailable — we just re-learn it next probe */
        }
      }
    } catch {
      /* offline — skip */
    }
  }, []);

  useEffect(() => {
    try {
      setTopic(localStorage.getItem(TOPIC_KEY));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (open) return;
    void probeUnread();
    const onVisible = () => {
      if (document.visibilityState === "visible") void probeUnread();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [open, probeUnread]);

  // Realtime while the panel is CLOSED: hold one EventSource on the thread's
  // ntfy topic. It costs nothing on Vercel or Neon while idle; a ping (owner
  // sent/edited/read) triggers a single unread probe. Hidden tabs ignore pings
  // and catch up via the focus probe. The open panel runs its own stream, so
  // this one closes while it's open.
  useEffect(() => {
    if (open || !topic || typeof EventSource === "undefined") return;
    let es: EventSource | null = null;
    try {
      es = new EventSource(`${NTFY_ORIGIN}/${encodeURIComponent(topic)}/sse`);
      es.onmessage = () => {
        if (document.visibilityState === "visible") void probeUnread();
      };
    } catch {
      es = null;
    }
    return () => es?.close();
  }, [open, topic, probeUnread]);

  // A waiting owner message opens the chat wherever the customer is — except
  // checkout, where it waits (badge showing) until they move on.
  useEffect(() => {
    if (unread > 0 && !open && !noAutoOpen) setOpen(true);
  }, [unread, open, noAutoOpen]);

  // Opening the panel shows (and marks read) everything, so the badge clears.
  useEffect(() => {
    if (open) setUnread(0);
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

  // Hide entirely on the admin area and on the full-page chat (that page IS the
  // conversation — a floating copy on top of it would double-poll and overlap).
  if (pathname.startsWith("/admin") || pathname.startsWith(FULL_CHAT_PATH)) return null;

  function openFullChat() {
    setOpen(false);
    router.push(FULL_CHAT_PATH);
  }

  return (
    <>
      {/* ───────── Panel ───────── */}
      <AnimatePresence>
        {open && (
          <div
            className="chat-glow pointer-events-none fixed inset-x-3 bottom-[5.5rem] z-50 rounded-3xl sm:inset-x-auto sm:right-5 sm:w-[360px] lg:bottom-[5.5rem]"
            style={panelBottom != null ? { bottom: panelBottom } : undefined}
          >
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              role="dialog"
              aria-label="Chat with AMP Direct"
              style={panelMaxH != null ? { maxHeight: panelMaxH } : undefined}
              className="pointer-events-auto flex h-[440px] w-full flex-col overflow-hidden rounded-3xl border border-[color:var(--c-line)] bg-[var(--c-panel)] text-[var(--c-ink)] shadow-[0_30px_70px_-20px_rgba(0,0,0,0.18)] dark:text-white dark:shadow-[0_30px_70px_-20px_rgba(0,0,0,0.75)] sm:h-[470px]"
            >
              {/* Header */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[color:var(--c-line-2)] bg-[var(--c-bg-2)] px-3.5 py-3 dark:border-white/8 dark:bg-[#0b0d11]">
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
                    onClick={openFullChat}
                    aria-label="Open full chat in your account"
                    title="Open in your account"
                    className="grid size-8 place-items-center rounded-full text-[var(--c-ink-3)] transition-all duration-150 hover:bg-[var(--c-fill-2)] hover:text-[var(--c-ink)] active:scale-95 dark:text-white/55 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <Maximize2 className="size-4" />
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

              <ChatConversation active={open} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Drag bounds — full viewport (minus a small margin); never intercepts input. */}
      <div ref={dragBoundsRef} aria-hidden className="pointer-events-none fixed inset-2 -z-10" />

      {/* ───────── Launcher (drag to reposition) ───────── */}
      <motion.button
        type="button"
        aria-label={open ? "Close chat" : unread > 0 ? `Chat with us — ${unread} unread message${unread === 1 ? "" : "s"}` : "Chat with us"}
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
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute -right-0.5 -top-0.5 z-20 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold leading-none text-white shadow-[0_2px_8px_rgba(0,0,0,0.45)] ring-2 ring-[#0b0d11] tabular-nums"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </motion.button>
    </>
  );
}
