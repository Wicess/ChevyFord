"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, Share, X } from "lucide-react";
import { toast } from "sonner";
import { usePwaStore } from "@/stores/pwa-store";
import { useChatPanelOpen } from "@/stores/chat-ui-store";
import { isIosSafari, isStandalone, supportsWebPush } from "@/lib/platform-detection";

/**
 * Tuning (mirrors WHAM): when no install banner is competing, pop in quickly.
 * Otherwise wait until the install banner has had its first run so the screen
 * never has two bottom-fixed cards stacked at once.
 */
const SHOW_FAST_MS = 4_000;
const SHOW_AFTER_INSTALL_BANNER_MS = 14_000;
const REAPPEAR_MS = 90_000;
const SUPPRESS_KEY = "amp.notif-prompt.dismissed-at";
const SUPPRESS_WINDOW_MS = 24 * 60 * 60 * 1000;

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

/**
 * Site-wide notifications opt-in prompt. Appears after a short delay on every
 * visit, on every route except admin/checkout. One tap subscribes the visitor
 * to web push — we register (ensure) the service worker, request permission,
 * build the PushSubscription and POST it to /api/push/subscribe in a single
 * gesture. 24h cool-down after dismissal; one in-session re-appear.
 */
export function NotificationsPrompt() {
  const pathname = usePathname();
  const chatOpen = useChatPanelOpen();
  const openIosGuide = usePwaStore((s) => s.openIosGuide);
  const installed = usePwaStore((s) => s.installed);
  const deferred = usePwaStore((s) => s.deferred);
  const isIos = usePwaStore((s) => s.isIos);

  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const reappearTimer = useRef<number | null>(null);

  const isAdmin = pathname?.startsWith("/admin") ?? false;
  const isCheckout = (pathname?.startsWith("/checkout") ?? false) && !(pathname?.startsWith("/checkout/success") ?? false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Push isn't set up (no VAPID key) → there's nothing to opt into, so never
    // show the prompt. Prevents shoppers tapping "Enable" and hitting the
    // "not configured yet" error. Degrades to a clean no-op, like our other
    // optional services.
    if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) return;
    if (isAdmin || isCheckout) return;
    if (typeof Notification === "undefined") return;
    if (Notification.permission === "denied") return;
    if (!supportsWebPush()) {
      if (!isIosSafari()) return;
    }

    try {
      const last = Number(localStorage.getItem(SUPPRESS_KEY) ?? "0");
      if (last && Date.now() - last < SUPPRESS_WINDOW_MS) return;
    } catch {
      /* localStorage disabled — fall through and show. */
    }

    let cancelled = false;

    async function maybeShow() {
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub) return; // already subscribed
      } catch {
        /* No SW yet — the click handler registers it. */
      }
      if (cancelled) return;
      const installBannerWillCompete = !installed && (deferred !== null || isIos);
      const delay = installBannerWillCompete ? SHOW_AFTER_INSTALL_BANNER_MS : SHOW_FAST_MS;
      window.setTimeout(() => {
        if (!cancelled) setVisible(true);
      }, delay);
    }
    void maybeShow();

    return () => {
      cancelled = true;
      if (reappearTimer.current) window.clearTimeout(reappearTimer.current);
    };
  }, [isAdmin, isCheckout, installed, deferred, isIos]);

  function snooze() {
    setVisible(false);
    try {
      localStorage.setItem(SUPPRESS_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
    if (reappearTimer.current) window.clearTimeout(reappearTimer.current);
    reappearTimer.current = window.setTimeout(() => {
      if (typeof Notification !== "undefined" && Notification.permission === "default") {
        setVisible(true);
      }
    }, REAPPEAR_MS);
  }

  async function enable() {
    const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapid) {
      toast.error("Notifications aren't configured on this site yet.");
      setVisible(false);
      return;
    }

    if (isIosSafari() && !isStandalone()) {
      setVisible(false);
      openIosGuide();
      return;
    }

    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      toast.error("Your browser doesn't support push notifications.");
      setVisible(false);
      return;
    }

    setPending(true);
    try {
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));

      if (!reg.active) {
        await new Promise<void>((resolve) => {
          const target = reg.installing ?? reg.waiting;
          if (!target) return resolve();
          target.addEventListener("statechange", () => {
            if (target.state === "activated") resolve();
          });
          window.setTimeout(() => resolve(), 6000);
        });
      }

      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setVisible(false);
        if (perm === "denied") toast.info("You can re-enable notifications later from your browser settings.");
        return;
      }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapid) as BufferSource,
      });
      const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: json.endpoint, keys: { p256dh: json.keys?.p256dh, auth: json.keys?.auth } }),
      });
      if (!res.ok) {
        toast.error("Couldn't save your subscription. Please try again.");
        return;
      }
      toast.success("You're in — we'll ping you when fresh drops land.");
      setVisible(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't enable notifications");
    } finally {
      setPending(false);
    }
  }

  if (!visible) return null;
  if (chatOpen) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[61] flex justify-center px-3 sm:bottom-6">
      <div className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border border-primary/30 bg-card p-4 text-card-foreground shadow-2xl ring-1 ring-black/5">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-md">
          <Bell className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">Enable notifications</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">
            Get restock &amp; new-drop alerts and your best deals on time. Tap once to opt in.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={enable}
              disabled={pending}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {isIosSafari() && !isStandalone() ? (
                <>
                  <Share className="size-3.5" /> {pending ? "…" : "How to enable"}
                </>
              ) : (
                <>
                  <Bell className="size-3.5" /> {pending ? "Enabling…" : "Enable"}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={snooze}
              className="rounded-full px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground"
            >
              Not now
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={snooze}
          aria-label="Dismiss notification prompt"
          className="shrink-0 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
