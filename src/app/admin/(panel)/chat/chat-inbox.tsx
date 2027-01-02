"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Ban,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  CircleCheck,
  Clock,
  FileText,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  MoreVertical,
  Paperclip,
  Pencil,
  PenSquare,
  Phone,
  Pin,
  PinOff,
  RotateCcw,
  Search,
  Send,
  Smartphone,
  Trash2,
  User,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NewMessageDialog } from "./new-message-dialog";
import { useViewportHeight } from "@/components/chat/use-viewport-height";
import { MessageBody } from "@/components/chat/message-body";

const CHAT_IDLE_MS = 60 * 1000;

type Thread = {
  publicId: string;
  name: string;
  email: string | null;
  lastMessageText: string | null;
  lastSender: string | null;
  lastMessageAt: string;
  unread: number;
  muted: boolean;
  customerOnline: boolean;
  pinned: boolean;
  lastOnSiteAt: string | null;
};

type Message = {
  id: string;
  sender: "CUSTOMER" | "ADMIN" | string;
  body: string;
  createdAt: string;
  deliveredAt?: string | null;
  readAt?: string | null;
  editedAt?: string | null;
  /** When the customer copied from / opened a link in this shop message. */
  copiedAt?: string | null;
  linkOpenedAt?: string | null;
  deleted?: boolean;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  attachmentName?: string | null;
  pending?: boolean;
};

type CustomerDetails = {
  name: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  appInstalled: boolean | null;
  appUninstalledAt: string | null;
  device: string | null;
  firstSeenAt: string | null;
  publicId: string;
};

function exactTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function timeLabel(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  if (mins < 60 * 24) return `${Math.floor(mins / 60)}h`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** "Seen 5m ago" from the newest site activity — online within 2 minutes. */
function lastSeenLabel(iso: string | null): { text: string; online: boolean } | null {
  if (!iso) return null;
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 2) return { text: "On site now", online: true };
  if (mins < 60) return { text: `Seen ${mins}m ago`, online: false };
  if (mins < 60 * 24) return { text: `Seen ${Math.floor(mins / 60)}h ago`, online: false };
  const days = Math.floor(mins / (60 * 24));
  if (days < 7) return { text: `Seen ${days}d ago`, online: false };
  return { text: `Seen ${new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`, online: false };
}

/** Owner's receipt on their own bubbles: one tick sent, two delivered, and
 *  torch-red (the site accent) once the customer has read it. */
function Receipt({ m }: { m: Message }) {
  if (m.pending) return <span>sending…</span>;
  if (m.readAt) {
    return (
      <span className="inline-flex items-center gap-0.5 text-primary" title={`Read ${exactTime(m.readAt)}`}>
        <CheckCheck className="size-3" /> Read
      </span>
    );
  }
  if (m.deliveredAt) {
    return (
      <span className="inline-flex items-center gap-0.5" title={`Delivered ${exactTime(m.deliveredAt)}`}>
        <CheckCheck className="size-3" /> Delivered
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5">
      <Check className="size-3" /> Sent
    </span>
  );
}

/**
 * Owner's inbox — thread list beside one conversation, adapted from WHAM to the
 * AMP admin shell and accent. Refresh is event-driven: one EventSource to the
 * shared chat topic on ntfy.sh (costs us nothing) wakes a reload only when a
 * real message lands, so an idle-but-open inbox never touches Neon. Without ntfy
 * wired up it falls back to idle-paused polling. Mobile collapses to one pane.
 *
 * Ticks: the owner sees all three (sent / delivered / read=torch-red); the
 * customer only ever gets a single tick (see chat-conversation).
 */
export function ChatInbox({
  ntfySignalUrl,
  initialPublicId,
}: {
  ntfySignalUrl?: string | null;
  initialPublicId?: string | null;
}) {
  // Publishes --app-vh, which the phone shell is sized against so the keyboard
  // shrinks the panel instead of shoving the composer off screen.
  useViewportHeight();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [customer, setCustomer] = useState<CustomerDetails | null>(null);
  const [customerOnline, setCustomerOnline] = useState(false);
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [status, setStatus] = useState<"OPEN" | "CLOSED">("OPEN");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<{ url: string; type: string; name: string } | null>(null);
  const [loadingThread, setLoadingThread] = useState(false);
  const [showClosed, setShowClosed] = useState(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [searchBusy, setSearchBusy] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [menuCoords, setMenuCoords] = useState<{ top: number; left: number } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [showNewMessage, setShowNewMessage] = useState(false);

  const activeRef = useRef<string | null>(null);
  activeRef.current = activeId;
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const msgMenuRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const sendingRef = useRef(false);
  const lastActivityRef = useRef(Date.now());
  const isTouch =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(pointer: coarse)").matches || "ontouchstart" in window);

  // Debounced search (300ms, min 2 chars) so a per-keystroke query never pins Neon.
  useEffect(() => {
    const term = search.trim();
    if (term.length > 0 && term.length < 2) return;
    if (term === query) return;
    setSearchBusy(true);
    const id = window.setTimeout(() => setQuery(term), 300);
    return () => window.clearTimeout(id);
  }, [search, query]);

  const loadThreads = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (showClosed) params.set("closed", "1");
      if (query.length >= 2) params.set("q", query);
      const qs = params.toString();
      const res = await fetch(`/api/admin/chat/threads${qs ? `?${qs}` : ""}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      // A refresh replaces the first page but keeps any older pages the owner
      // already scrolled into, so a new message never collapses the list.
      setThreads((prev) => {
        const fresh: Thread[] = data.threads ?? [];
        const ids = new Set(fresh.map((t) => t.publicId));
        const oldest = fresh.length ? fresh[fresh.length - 1].lastMessageAt : null;
        const older = oldest ? prev.filter((t) => !ids.has(t.publicId) && !t.pinned && t.lastMessageAt < oldest) : [];
        return [...fresh, ...older];
      });
      if (!olderLoadedRef.current) setHasMore(!!data.hasMore);
    } catch {
      /* transient */
    } finally {
      setSearchBusy(false);
    }
  }, [showClosed, query]);

  // A new search / closed filter is a different list: drop older pages.
  const olderLoadedRef = useRef(false);
  useEffect(() => {
    olderLoadedRef.current = false;
    setThreads([]);
    setSelected(new Set());
  }, [showClosed, query]);

  // "Load older" — pages back by the oldest unpinned conversation on screen.
  const loadOlder = useCallback(async () => {
    const oldest = [...threads].filter((t) => !t.pinned).pop();
    if (!oldest || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const params = new URLSearchParams({ before: oldest.lastMessageAt });
      if (showClosed) params.set("closed", "1");
      if (query.length >= 2) params.set("q", query);
      const res = await fetch(`/api/admin/chat/threads?${params}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setThreads((prev) => {
        const ids = new Set(prev.map((t) => t.publicId));
        return [...prev, ...((data.threads ?? []) as Thread[]).filter((t) => !ids.has(t.publicId))];
      });
      olderLoadedRef.current = true;
      setHasMore(!!data.hasMore);
    } catch {
      /* transient */
    } finally {
      setLoadingOlder(false);
    }
  }, [threads, loadingOlder, showClosed, query]);

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function bulkDelete() {
    const ids = [...selected];
    setConfirmBulk(false);
    if (!ids.length) return;
    const res = await fetch("/api/admin/chat/threads", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    }).catch(() => null);
    if (!res?.ok) {
      setFlash("Couldn't delete those conversations");
      return;
    }
    setThreads((prev) => prev.filter((t) => !selected.has(t.publicId)));
    if (activeId && selected.has(activeId)) setActiveId(null);
    setSelected(new Set());
    setSelectMode(false);
  }

  async function togglePin(t: Thread) {
    const next = !t.pinned;
    setThreads((prev) => prev.map((x) => (x.publicId === t.publicId ? { ...x, pinned: next } : x)));
    await fetch(`/api/admin/chat/${t.publicId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: next ? "pin" : "unpin" }),
    }).catch(() => null);
    void loadThreads();
  }

  const loadThread = useCallback(async (publicId: string) => {
    try {
      const res = await fetch(`/api/admin/chat/${publicId}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setMessages(data.messages ?? []);
      if (data.customer) setCustomer(data.customer as CustomerDetails);
      if (data.thread) {
        setCustomerOnline(!!data.thread.customerOnline);
        setMuted(!!data.thread.muted);
        if (typeof data.thread.blocked === "boolean") setBlocked(data.thread.blocked);
      }
    } catch {
      /* transient */
    }
  }, []);

  const openThread = useCallback(
    async (publicId: string) => {
      if (isTouch && typeof window !== "undefined") {
        window.history.pushState({ chatThreadOpen: true }, "");
      }
      setActiveId(publicId);
      setLoadingThread(true);
      setShowDetails(false);
      await loadThread(publicId);
      setLoadingThread(false);
      // Opening already marks read server-side; clear the badge locally too.
      setThreads((prev) => prev.map((t) => (t.publicId === publicId ? { ...t, unread: 0 } : t)));
    },
    [loadThread, isTouch],
  );

  // Activity + wake-on-focus (both the ntfy path and the poll fallback gate on it).
  useEffect(() => {
    const mark = () => {
      lastActivityRef.current = Date.now();
    };
    const onWake = () => {
      if (document.visibilityState !== "visible") return;
      lastActivityRef.current = Date.now();
      loadThreads();
      if (activeRef.current) loadThread(activeRef.current);
    };
    const ACT = ["mousedown", "keydown", "scroll", "touchstart", "wheel", "mousemove"];
    ACT.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    return () => {
      ACT.forEach((e) => window.removeEventListener(e, mark));
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
    };
  }, [loadThreads, loadThread]);

  // Primary path: one EventSource to the ntfy chat topic; reload only on a real
  // message. No timer, so an idle inbox lets Neon sleep.
  useEffect(() => {
    if (!ntfySignalUrl) return;
    const refresh = () => {
      lastActivityRef.current = Date.now();
      loadThreads();
      if (activeRef.current) loadThread(activeRef.current);
    };
    let es: EventSource | null = null;
    try {
      es = new EventSource(ntfySignalUrl);
    } catch {
      return;
    }
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (data?.event && data.event !== "message") return;
      } catch {
        /* treat as message */
      }
      refresh();
    };
    es.onopen = () => refresh();
    return () => es?.close();
  }, [ntfySignalUrl, loadThreads, loadThread]);

  // Fallback polling (only when ntfy isn't wired up), idle-paused.
  useEffect(() => {
    loadThreads();
    if (ntfySignalUrl || query.length >= 2) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - lastActivityRef.current < CHAT_IDLE_MS) {
        loadThreads();
        if (activeRef.current) loadThread(activeRef.current);
      }
    }, 8000);
    return () => window.clearInterval(id);
  }, [loadThreads, loadThread, query, ntfySignalUrl]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  // Deep-linked from an ntfy alert → open that thread straight away.
  useEffect(() => {
    if (initialPublicId) void openThread(initialPublicId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPublicId]);

  // Mobile hardware Back closes the open thread instead of leaving the page.
  useEffect(() => {
    const onPop = () => {
      if (activeRef.current) setActiveId(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Dismiss the message menu on outside click / Esc / scroll.
  useEffect(() => {
    if (!menuFor) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Element;
      if (msgMenuRef.current?.contains(t) || t.closest?.("[data-msg-menu-trigger]")) return;
      setMenuFor(null);
      setMenuCoords(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuFor(null);
        setMenuCoords(null);
      }
    };
    const close = () => {
      setMenuFor(null);
      setMenuCoords(null);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [menuFor]);

  // Dismiss the details card on outside click / Esc.
  useEffect(() => {
    if (!showDetails) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t || detailsRef.current?.contains(t) || t.closest("[data-details-toggle]")) return;
      setShowDetails(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowDetails(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [showDetails]);

  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 3000);
    return () => window.clearTimeout(t);
  }, [flash]);

  function openMsgMenu(trigger: HTMLElement, id: string, width: number, items: number) {
    const r = trigger.getBoundingClientRect();
    const estH = 10 + items * 38;
    const openDown = r.top - estH - 6 < 8 && r.bottom + estH + 6 < window.innerHeight;
    setMenuCoords({
      top: openDown ? r.bottom + 6 : Math.max(8, r.top - estH - 6),
      left: Math.max(8, Math.min(r.right - width, window.innerWidth - width - 8)),
    });
    setMenuFor(id);
  }

  const active = threads.find((t) => t.publicId === activeId) ?? null;

  async function post(body: Record<string, unknown>) {
    if (!activeId) return null;
    return fetch(`/api/admin/chat/${activeId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
  }

  async function uploadFile(file: File) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (active) fd.append("threadPublicId", active.publicId);
      const res = await fetch("/api/chat/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setPendingAttachment({ url: data.url, type: data.type, name: data.name });
      } else {
        setFlash(data?.error ?? "Upload failed");
      }
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function reply() {
    const text = draft.trim();
    if ((!text && !pendingAttachment) || !activeId || sending || sendingRef.current) return;
    sendingRef.current = true;
    setDraft("");
    const attachment = pendingAttachment;
    setPendingAttachment(null);
    setSending(true);
    const optimistic: Message = {
      id: `pending-${Date.now()}`,
      sender: "ADMIN",
      body: text,
      createdAt: new Date().toISOString(),
      attachmentUrl: attachment?.url ?? null,
      attachmentType: attachment?.type ?? null,
      attachmentName: attachment?.name ?? null,
      pending: true,
    };
    setMessages((prev) => [...prev, optimistic]);
    try {
      const res = await post({
        action: "reply",
        body: text,
        attachment: attachment
          ? { url: attachment.url, contentType: attachment.type, name: attachment.name }
          : null,
      });
      if (!res || !res.ok) throw new Error("failed");
      const data = await res.json();
      setMessages((prev) => {
        const cleaned = prev.filter((m) => m.id !== optimistic.id && m.id !== data.message?.id);
        return data.message ? [...cleaned, { ...data.message, pending: false }] : cleaned;
      });
      loadThreads();
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setDraft(text);
    } finally {
      setSending(false);
      sendingRef.current = false;
    }
  }

  async function saveEdit() {
    if (!editing) return;
    const body = editing.body.trim();
    if (!body) return;
    const id = editing.id;
    setEditing(null);
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, body, editedAt: new Date().toISOString() } : m)),
    );
    await post({ action: "edit", messageId: id, body });
    loadThreads();
  }

  async function deleteMessage(messageId: string) {
    setMenuFor(null);
    setMenuCoords(null);
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    await post({ action: "delete-message", messageId });
    loadThreads();
  }

  async function emailMessage(messageId: string) {
    setMenuFor(null);
    setMenuCoords(null);
    const res = await post({ action: "email-message", messageId });
    const data = await res?.json().catch(() => null);
    setFlash(res?.ok && data?.ok ? `Emailed to ${data.emailedTo ?? "the customer"}` : data?.error ?? "Couldn't email that");
  }

  async function toggleMute() {
    const next = !muted;
    setMuted(next);
    await post({ action: next ? "mute" : "unmute" });
    loadThreads();
  }

  async function toggleBlock() {
    const next = !blocked;
    setBlocked(next);
    const res = await post({ action: next ? "block" : "unblock" });
    const data = await res?.json().catch(() => null);
    if (!res || !res.ok || (data && data.ok === false)) {
      setBlocked(!next);
      setFlash(data?.error ?? `Couldn't ${next ? "block" : "unblock"} this visitor`);
      return;
    }
    if (next) {
      setStatus("CLOSED");
      loadThreads();
    }
  }

  async function toggleStatus() {
    const next = status === "OPEN" ? "CLOSED" : "OPEN";
    setStatus(next);
    await post({ action: next === "CLOSED" ? "close" : "open" });
    loadThreads();
  }

  async function deleteThread() {
    if (!activeId) return;
    const id = activeId;
    setConfirmDelete(false);
    setActiveId(null);
    setMessages([]);
    setThreads((prev) => prev.filter((t) => t.publicId !== id));
    await fetch(`/api/admin/chat/${id}`, { method: "DELETE" }).catch(() => {});
    loadThreads();
  }

  const totalUnread = threads.reduce((n, t) => n + t.unread, 0);
  const canSend = (!!draft.trim() || !!pendingAttachment) && !sending && !uploading;

  return (
    /* Phone: pinned to the viewport under the h-14 topbar, so the shell never
       scrolls and only the list / conversation panes move (the WhatsApp model),
       sized from --app-vh so the keyboard can't push the composer away. Tablet:
       a bordered card in the page flow. Desktop: a full-height app beside the
       fixed sidebar. */
    <div className="fixed inset-x-0 top-14 z-30 flex h-[calc(var(--app-vh,100svh)_-_3.5rem)] overflow-hidden bg-card sm:static sm:z-auto sm:h-[calc(100vh_-_8rem)] sm:rounded-xl sm:border lg:fixed lg:left-64 lg:right-0 lg:top-0 lg:z-20 lg:h-screen lg:rounded-none lg:border-0">
      {confirmDelete && active && (
        <div
          className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && setConfirmDelete(false)}
        >
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl">
            <p className="text-sm font-bold">Delete this conversation with {active.name}?</p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Every message in it goes too, for both of you, and it can&rsquo;t be undone. They can still
              start a new conversation afterwards.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
              >
                Keep it
              </button>
              <button
                type="button"
                onClick={() => void deleteThread()}
                className="rounded-lg bg-destructive px-3.5 py-2 text-sm font-bold text-destructive-foreground transition-transform active:scale-95"
              >
                Delete conversation
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmBulk && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && setConfirmBulk(false)}
        >
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl">
            <p className="text-sm font-bold">
              Delete {selected.size} conversation{selected.size === 1 ? "" : "s"}?
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Every message in them is removed for good, on your side and the customer&rsquo;s.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmBulk(false)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void bulkDelete()}
                className="rounded-lg bg-destructive px-3 py-2 text-sm font-bold text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {showNewMessage && (
        <NewMessageDialog
          onClose={() => setShowNewMessage(false)}
          onSent={(publicId) => {
            setShowNewMessage(false);
            void loadThreads();
            openThread(publicId);
          }}
        />
      )}

      {/* Thread list */}
      <aside className={cn("flex w-full flex-col border-r sm:w-[300px] lg:w-[340px]", activeId ? "hidden sm:flex" : "flex")}>
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2.5">
          <p className="text-sm font-bold sm:text-xs sm:uppercase sm:tracking-wider sm:text-muted-foreground">
            Conversations{totalUnread > 0 ? ` · ${totalUnread}` : ""}
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowClosed((v) => !v)}
              className="text-[11px] font-semibold text-muted-foreground transition-colors hover:text-primary"
            >
              {showClosed ? "Hide closed" : "Show closed"}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectMode((v) => !v);
                setSelected(new Set());
              }}
              className={cn(
                "text-[11px] font-semibold transition-colors hover:text-primary",
                selectMode ? "text-primary" : "text-muted-foreground",
              )}
            >
              {selectMode ? "Done" : "Select"}
            </button>
            <button
              type="button"
              onClick={() => setShowNewMessage(true)}
              aria-label="New message"
              title="New message"
              className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground transition-transform hover:opacity-90 active:scale-95"
            >
              <PenSquare className="size-4" />
            </button>
          </div>
        </div>

        {selectMode && (
          <div className="flex items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2 text-xs">
            <button
              type="button"
              onClick={() =>
                setSelected((prev) => (prev.size === threads.length ? new Set() : new Set(threads.map((t) => t.publicId))))
              }
              className="font-semibold text-muted-foreground hover:text-foreground"
            >
              {selected.size === threads.length && threads.length > 0 ? "Clear all" : "Select all"}
            </button>
            <span className="text-muted-foreground">{selected.size} selected</span>
            <button
              type="button"
              disabled={selected.size === 0}
              onClick={() => setConfirmBulk(true)}
              className="inline-flex items-center gap-1 rounded-md bg-destructive px-2.5 py-1.5 font-bold text-white disabled:opacity-40"
            >
              <Trash2 className="size-3.5" /> Delete
            </button>
          </div>
        )}

        <div className="border-b px-3 py-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email or message…"
              aria-label="Search conversations"
              className="w-full rounded-lg border bg-background py-2 pl-8 pr-8 text-[13px] outline-none transition-colors placeholder:text-muted-foreground focus:border-primary sm:py-1.5 sm:text-xs"
            />
            {searchBusy && search.trim().length >= 2 ? (
              <Loader2 className="absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
            ) : search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex-1 divide-y overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {threads.length === 0 ? (
            <div className="px-3 py-10 text-center text-xs text-muted-foreground">
              {query.length >= 2 ? `Nothing matches “${query}”.` : "No conversations yet."}
            </div>
          ) : (
            threads.map((t) => (
              <button
                key={t.publicId}
                type="button"
                onClick={() => (selectMode ? toggleSelected(t.publicId) : openThread(t.publicId))}
                className={cn(
                  "flex w-full items-start gap-3 px-3 py-3.5 text-left transition-colors hover:bg-muted/50 active:bg-muted",
                  t.publicId === activeId && !selectMode && "bg-primary/5",
                  selectMode && selected.has(t.publicId) && "bg-primary/10",
                )}
              >
                {selectMode && (
                  <span
                    aria-hidden
                    className={cn(
                      "mt-3 grid size-4 shrink-0 place-items-center rounded border",
                      selected.has(t.publicId) ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40",
                    )}
                  >
                    {selected.has(t.publicId) && <Check className="size-3" />}
                  </span>
                )}
                <span className="relative mt-0.5 grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                  <User className="size-4" />
                  {t.customerOnline && (
                    <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-card bg-emerald-500" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1">
                      {t.pinned ? <Pin className="size-3 shrink-0 fill-current text-primary" aria-label="Pinned" /> : null}
                      {t.muted ? <BellOff className="size-3 shrink-0 text-muted-foreground" aria-label="Muted" /> : null}
                      <span className="truncate text-sm font-semibold">{t.name}</span>
                    </span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">{timeLabel(t.lastMessageAt)}</span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5">
                    <span className="line-clamp-1 flex-1 text-[12px] text-muted-foreground">
                      {t.lastSender === "ADMIN" ? "You: " : ""}
                      {t.lastMessageText ?? "—"}
                    </span>
                    {t.unread > 0 && (
                      <span className="grid min-w-[18px] shrink-0 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                        {t.unread}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5">
                    {(() => {
                      const seen = lastSeenLabel(t.lastOnSiteAt);
                      return seen ? (
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-1.5 py-px text-[9px] font-bold",
                            seen.online ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground",
                          )}
                        >
                          {seen.text}
                        </span>
                      ) : null;
                    })()}
                    <span className="min-w-0 truncate font-mono text-[10px] text-muted-foreground/70">
                      {t.publicId}
                      {t.email ? ` · ${t.email}` : ""}
                    </span>
                  </span>
                </span>
              </button>
            ))
          )}
          {hasMore && threads.length > 0 && (
            <div className="p-3">
              <button
                type="button"
                onClick={() => void loadOlder()}
                disabled={loadingOlder}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60"
              >
                {loadingOlder ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Load older conversations
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Conversation */}
      <section className={cn("flex min-w-0 flex-1 flex-col", activeId ? "flex" : "hidden sm:flex")}>
        {!active ? (
          <div className="grid flex-1 place-items-center text-center">
            <div>
              <MessageCircle className="mx-auto size-8 text-muted-foreground/40" />
              <p className="mt-2 text-sm text-muted-foreground">Pick a conversation</p>
            </div>
          </div>
        ) : (
          <>
            <header className="flex items-center gap-1.5 border-b px-2 py-2.5 sm:gap-2 sm:px-3">
              <button
                type="button"
                onClick={() => (isTouch ? window.history.back() : setActiveId(null))}
                className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-transform active:scale-95 sm:hidden"
                aria-label="Back to conversations"
              >
                <ArrowLeft className="size-4" />
              </button>
              <div className="min-w-0 flex-1">
                <p className="flex min-w-0 items-center gap-1.5 text-[15px] font-bold leading-tight sm:text-sm">
                  <span className="min-w-0 truncate">{active.name}</span>
                  <span className={cn("size-2 shrink-0 rounded-full", customerOnline ? "bg-emerald-500" : "bg-muted-foreground/30")} />
                  <span className="hidden text-[10px] font-medium text-muted-foreground sm:inline">
                    {customerOnline ? "in chat now" : (lastSeenLabel(active.lastOnSiteAt)?.text.toLowerCase() ?? "away")}
                  </span>
                </p>
                <p className="truncate font-mono text-[11px] text-muted-foreground">
                  {active.publicId}
                  {active.email ? ` · ${active.email}` : " · no email yet"}
                </p>
              </div>
              <div role="toolbar" aria-label="Conversation actions" className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
                <button
                  type="button"
                  data-details-toggle
                  onClick={() => setShowDetails((v) => !v)}
                  aria-label="Customer details"
                  aria-pressed={showDetails}
                  title="Customer details"
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-lg transition-colors active:scale-95",
                    showDetails ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  <User className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void toggleStatus()}
                  aria-label={status === "OPEN" ? "Close conversation" : "Reopen conversation"}
                  title={status === "OPEN" ? "Close" : "Reopen"}
                  className="grid size-9 shrink-0 place-items-center rounded-lg text-emerald-600 transition-colors hover:bg-muted active:scale-95"
                >
                  {status === "OPEN" ? <CircleCheck className="size-4" /> : <RotateCcw className="size-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => void togglePin(active)}
                  aria-label={active.pinned ? "Unpin conversation" : "Pin conversation"}
                  aria-pressed={active.pinned}
                  title={active.pinned ? "Pinned — tap to unpin" : "Pin to the top of the inbox"}
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-lg transition-colors active:scale-95",
                    active.pinned ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  {active.pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleMute()}
                  aria-label={muted ? "Unmute" : "Mute"}
                  aria-pressed={muted}
                  title={muted ? "Muted — tap to unmute" : "Mute — their messages stop reaching you"}
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-lg transition-colors active:scale-95",
                    muted ? "bg-amber-100 text-amber-700" : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  {muted ? <BellOff className="size-4" /> : <Bell className="size-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleBlock()}
                  aria-label={blocked ? "Unblock visitor" : "Block visitor's IP"}
                  aria-pressed={blocked}
                  title={blocked ? "Blocked — tap to unblock" : "Block visitor — bans their IP from the site"}
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-lg transition-colors active:scale-95",
                    blocked ? "bg-destructive/15 text-destructive" : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  <Ban className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Delete conversation"
                  title="Delete conversation"
                  className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive active:scale-95"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </header>

            {showDetails && (
              <div ref={detailsRef} className="border-b bg-card px-4 py-3">
                <p className="mb-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Customer details</p>
                <dl className="grid gap-x-6 gap-y-2.5 text-[13px] sm:grid-cols-2">
                  {[
                    { icon: <User className="size-3.5" />, label: "Name", value: customer?.name ?? null },
                    { icon: <Mail className="size-3.5" />, label: "Email", value: customer?.email ?? active.email ?? null },
                    { icon: <Phone className="size-3.5" />, label: "Phone", value: customer?.phone ?? null },
                    {
                      icon: <MapPin className="size-3.5" />,
                      label: "Location",
                      value: [customer?.city, customer?.state, customer?.country].filter(Boolean).join(", ") || null,
                    },
                  ]
                    .filter((r) => r.value)
                    .map((r) => (
                      <div key={r.label} className="flex min-w-0 items-center gap-2">
                        <span className="grid size-6 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">{r.icon}</span>
                        <span className="shrink-0 text-muted-foreground">{r.label}</span>
                        <span className="min-w-0 truncate font-medium">{r.value}</span>
                      </div>
                    ))}
                </dl>
                {customer && (customer.appInstalled !== null || customer.device) && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                    {customer.appInstalled !== null && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 ring-1",
                          customer.appInstalled
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : customer.appUninstalledAt
                              ? "bg-amber-50 text-amber-700 ring-amber-200"
                              : "bg-muted text-muted-foreground ring-transparent",
                        )}
                      >
                        <Smartphone className="size-3" />
                        {customer.appInstalled ? "App installed" : customer.appUninstalledAt ? "App uninstalled" : "No app"}
                      </span>
                    )}
                    {customer.device && <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">{customer.device}</span>}
                  </div>
                )}
                {customer?.firstSeenAt && (
                  <p className="mt-2.5 flex items-center gap-1.5 text-[12px] text-muted-foreground">
                    <Clock className="size-3.5 shrink-0" />
                    <span>First seen</span>
                    <span className="font-medium text-foreground">{exactTime(customer.firstSeenAt)}</span>
                  </p>
                )}
              </div>
            )}

            {flash && (
              <div className="pointer-events-none flex justify-center px-4 pt-2">
                <div className="pointer-events-auto rounded-full bg-foreground px-3.5 py-1.5 text-xs font-medium text-background shadow-lg">
                  {flash}
                </div>
              </div>
            )}

            <div
              ref={scrollRef}
              className="flex-1 space-y-3 overflow-y-auto bg-muted/30 px-3 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {loadingThread ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  <Loader2 className="mx-auto size-4 animate-spin" />
                </p>
              ) : messages.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">No messages yet.</p>
              ) : (
                messages.map((m) => {
                  const mine = m.sender === "ADMIN";
                  // Automatic shop messages (payment details, invoice, receipt) were
                  // sent on the shop's behalf, so they sit on the shop's side too —
                  // only what the customer typed belongs on the left.
                  const auto = m.sender === "SYSTEM";
                  const fromShop = mine || auto;
                  // The customer copied the handle/amount or opened the pay link —
                  // the bubble turns green so the owner sees it was picked up.
                  const engaged = fromShop && !m.deleted && !!(m.copiedAt || m.linkOpenedAt);
                  const isEditing = editing?.id === m.id;
                  const isImage = (m.attachmentType ?? "").startsWith("image/") && m.attachmentUrl;
                  return (
                    <div key={m.id} className={cn("group flex items-end gap-1", fromShop ? "justify-end" : "justify-start")}>
                      {fromShop && !m.deleted && !isEditing && (
                        <div className="relative flex opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                          <button
                            type="button"
                            data-msg-menu-trigger
                            onClick={(e) => {
                              e.stopPropagation();
                              if (menuFor === m.id) {
                                setMenuFor(null);
                                setMenuCoords(null);
                              } else openMsgMenu(e.currentTarget, m.id, 160, 3);
                            }}
                            aria-label="Message options"
                            className="grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted active:scale-95"
                          >
                            <MoreVertical className="size-3.5" />
                          </button>
                          {menuFor === m.id &&
                            menuCoords &&
                            typeof document !== "undefined" &&
                            createPortal(
                              <div
                                ref={msgMenuRef}
                                style={{ position: "fixed", top: menuCoords.top, left: menuCoords.left, width: 160 }}
                                className="z-[100] overflow-hidden rounded-xl border bg-popover py-1 shadow-xl"
                              >
                                {mine && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditing({ id: m.id, body: m.body });
                                      setMenuFor(null);
                                      setMenuCoords(null);
                                    }}
                                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium transition-colors hover:bg-muted"
                                  >
                                    <Pencil className="size-3.5" /> Edit
                                  </button>
                                )}
                                {m.body.trim() && (
                                  <button
                                    type="button"
                                    onClick={() => void emailMessage(m.id)}
                                    disabled={!customer?.email && !active.email}
                                    title={customer?.email || active.email ? "Email this message to the customer" : "No email on file yet"}
                                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                                  >
                                    <Mail className="size-3.5" /> Send to email
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void deleteMessage(m.id)}
                                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
                                >
                                  <Trash2 className="size-3.5" /> Delete
                                </button>
                              </div>,
                              document.body,
                            )}
                        </div>
                      )}

                      <div className="flex max-w-[85%] flex-col gap-1 sm:max-w-[24rem]">
                        {isEditing ? (
                          <div className="rounded-2xl bg-card p-2 shadow-sm ring-2 ring-primary/40">
                            <textarea
                              autoFocus
                              value={editing.body}
                              onChange={(e) => setEditing({ id: m.id, body: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" && !e.shiftKey) {
                                  e.preventDefault();
                                  void saveEdit();
                                }
                                if (e.key === "Escape") setEditing(null);
                              }}
                              rows={2}
                              className="w-full resize-none rounded-lg border px-2.5 py-2 text-sm outline-none focus:border-primary"
                            />
                            <div className="mt-1.5 flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditing(null)}
                                className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => void saveEdit()}
                                disabled={!editing.body.trim()}
                                className="rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground disabled:opacity-40"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            className={cn(
                              "overflow-hidden text-sm leading-relaxed",
                              m.deleted
                                ? "rounded-2xl border border-dashed px-3.5 py-2 text-muted-foreground"
                                : mine
                                  ? cn(
                                      "rounded-2xl rounded-br-md text-primary-foreground shadow-sm transition-colors duration-500",
                                      engaged ? "bg-emerald-600" : "bg-primary",
                                      m.pending && "opacity-70",
                                    )
                                  : auto
                                    ? cn(
                                        "rounded-2xl rounded-br-md text-foreground shadow-sm ring-1 transition-colors duration-500",
                                        engaged ? "bg-emerald-50 ring-emerald-500/50 dark:bg-emerald-500/10" : "bg-primary/[0.07] ring-primary/20",
                                      )
                                    : "rounded-2xl rounded-bl-md bg-card text-foreground shadow-sm ring-1 ring-border",
                            )}
                          >
                            {m.deleted ? (
                              <span className="text-xs italic">Message removed</span>
                            ) : (
                              <>
                                {isImage ? (
                                  <a href={m.attachmentUrl!} target="_blank" rel="noopener noreferrer" className="block">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={m.attachmentUrl!} alt={m.attachmentName ?? "Attachment"} loading="lazy" className="block h-auto w-full max-w-[300px]" />
                                  </a>
                                ) : m.attachmentUrl ? (
                                  <a
                                    href={m.attachmentUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={cn("m-2 flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium hover:underline", mine ? "bg-white/15" : "bg-muted")}
                                  >
                                    <FileText className="size-4 shrink-0" />
                                    <span className="truncate">{m.attachmentName ?? "Attachment"}</span>
                                  </a>
                                ) : null}
                                {m.body.trim() && <div className="whitespace-pre-wrap break-words px-3.5 py-2"><MessageBody body={m.body} /></div>}
                              </>
                            )}
                          </div>
                        )}
                        <span className={cn("px-1 text-[10px] tabular-nums text-muted-foreground", fromShop ? "text-right" : "")}>
                          {mine ? <Receipt m={m} /> : auto ? <>Sent automatically · {exactTime(m.createdAt)}</> : exactTime(m.createdAt)}
                          {m.editedAt && !m.deleted ? <span className="italic"> · edited</span> : null}
                          {engaged ? (
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {" · "}
                              {[
                                m.copiedAt ? `Copied ${exactTime(m.copiedAt)}` : null,
                                m.linkOpenedAt ? `Link opened ${exactTime(m.linkOpenedAt)}` : null,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          ) : null}
                        </span>
                      </div>

                      {!fromShop && !m.deleted && (
                        <div className="relative flex opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                          <button
                            type="button"
                            data-msg-menu-trigger
                            onClick={(e) => {
                              e.stopPropagation();
                              if (menuFor === m.id) {
                                setMenuFor(null);
                                setMenuCoords(null);
                              } else openMsgMenu(e.currentTarget, m.id, 160, 1);
                            }}
                            aria-label="Message options"
                            className="grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted active:scale-95"
                          >
                            <MoreVertical className="size-3.5" />
                          </button>
                          {menuFor === m.id &&
                            menuCoords &&
                            typeof document !== "undefined" &&
                            createPortal(
                              <div
                                ref={msgMenuRef}
                                style={{ position: "fixed", top: menuCoords.top, left: menuCoords.left, width: 160 }}
                                className="z-[100] overflow-hidden rounded-xl border bg-popover py-1 shadow-xl"
                              >
                                <button
                                  type="button"
                                  onClick={() => void deleteMessage(m.id)}
                                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
                                >
                                  <Trash2 className="size-3.5" /> Delete message
                                </button>
                              </div>,
                              document.body,
                            )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="border-t bg-card p-2.5">
              {pendingAttachment && (
                <div className="mb-2 flex items-center gap-2 rounded-lg bg-muted p-1.5">
                  {pendingAttachment.type.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={pendingAttachment.url} alt="Attachment preview" className="size-10 rounded object-cover" />
                  ) : (
                    <span className="grid size-10 place-items-center rounded bg-background text-muted-foreground">
                      <FileText className="size-4" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">{pendingAttachment.name}</span>
                  <button
                    type="button"
                    onClick={() => setPendingAttachment(null)}
                    aria-label="Remove attachment"
                    className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-background"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              )}
              <div className="flex items-end gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadFile(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  aria-label="Attach an image or file"
                  className="grid size-11 shrink-0 place-items-center rounded-xl border text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-40 sm:size-10"
                >
                  {uploading ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />}
                </button>
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !isTouch) {
                      e.preventDefault();
                      void reply();
                    }
                  }}
                  rows={1}
                  placeholder="Reply…"
                  aria-label="Reply"
                  className="max-h-40 min-h-[44px] flex-1 resize-none overflow-y-auto rounded-xl border px-3 py-3 text-[16px] leading-relaxed outline-none focus:border-primary sm:min-h-[40px] sm:py-2.5 sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => void reply()}
                  disabled={!canSend}
                  aria-label="Send reply"
                  className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition-transform hover:brightness-110 active:scale-95 disabled:opacity-40 sm:size-10"
                >
                  <Send className="size-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
