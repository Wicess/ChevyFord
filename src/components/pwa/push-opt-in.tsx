"use client";

import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";

const DISMISS_KEY = "amp-push-dismissed";
const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function fireEvent(type: string) {
  try {
    navigator.sendBeacon?.(
      "/api/pwa/event",
      new Blob([JSON.stringify({ type, os: navigator.platform })], { type: "application/json" }),
    );
  } catch {
    /* ignore */
  }
}

/**
 * Dismissible push opt-in prompt. Self-gates: only appears when VAPID is
 * configured, the browser supports push, permission is still "default", and the
 * shopper hasn't dismissed it. Subscribes via the service worker and persists to
 * /api/push/subscribe. Renders nothing otherwise — a pure enhancement.
 */
export function PushOptIn() {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!VAPID) return;
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
    if (Notification.permission !== "default") return;
    try {
      if (localStorage.getItem(DISMISS_KEY)) return;
    } catch {
      /* ignore */
    }
    // Delay a touch so it doesn't fight the first paint / other prompts.
    const t = setTimeout(() => {
      setShow(true);
      fireEvent("prompt_shown");
    }, 6000);
    return () => clearTimeout(t);
  }, []);

  if (!show) return null;

  const dismiss = (accepted: boolean) => {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
    setShow(false);
    fireEvent(accepted ? "prompt_accepted" : "prompt_dismissed");
  };

  async function enable() {
    if (!VAPID) return;
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID) as BufferSource,
      });
      const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh: string; auth: string } };
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
      });
      dismiss(true);
    } catch {
      // permission denied or subscribe failed — hide and don't nag
      dismiss(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 z-[60] mx-auto max-w-sm rounded-xl border border-border bg-card p-4 shadow-soft-xl sm:left-4 sm:right-auto">
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => dismiss(false)}
        className="absolute right-2 top-2 rounded-full p-1 text-muted-foreground hover:bg-muted"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <Bell className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold">Get drop &amp; restock alerts</p>
          <p className="mt-0.5 text-xs text-muted-foreground">New Chevy &amp; Ford parts and deals, straight to your device.</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={enable}
              disabled={busy}
              className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-60"
            >
              {busy ? "Enabling…" : "Enable"}
            </button>
            <button
              type="button"
              onClick={() => dismiss(false)}
              className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium text-muted-foreground hover:bg-muted"
            >
              Not now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
