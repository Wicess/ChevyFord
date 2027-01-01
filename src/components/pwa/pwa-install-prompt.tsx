"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Download, Share, X } from "lucide-react";
import { toast } from "sonner";
import { usePwaStore, type DeferredPrompt } from "@/stores/pwa-store";
import { useChatPanelOpen } from "@/stores/chat-ui-store";
import { subscribeCart, cartCount } from "@/lib/cart-store";
import { isIosDevice, isStandalone, isInAppBrowser } from "@/lib/platform-detection";
import { useDiscountRates } from "@/hooks/use-discount-rates";
import { SITE } from "@/lib/constants";

const REAPPEAR_MS = 10_000;
const FIRST_SHOW_MS = 5_000;

const checkStandalone = isStandalone;
const checkIos = isIosDevice;

// Persistent install flag so the checkout discount survives the browser-vs-
// standalone context switch on the same device (display-mode: standalone only
// matches while actually inside the installed app).
const PWA_INSTALLED_KEY = "amp_pwa_installed";
function markInstalledLocal() {
  try {
    localStorage.setItem(PWA_INSTALLED_KEY, "1");
  } catch {
    /* ignore */
  }
}
function clearInstalledLocal() {
  try {
    localStorage.removeItem(PWA_INSTALLED_KEY);
  } catch {
    /* ignore */
  }
}
function isInstalledLocal(): boolean {
  try {
    return localStorage.getItem(PWA_INSTALLED_KEY) === "1";
  } catch {
    return false;
  }
}

type FunnelEvent =
  | "prompt_shown"
  | "prompt_accepted"
  | "prompt_dismissed"
  | "ios_guide_opened"
  | "installed"
  | "uninstalled";

function logEvent(type: FunnelEvent, detail?: string) {
  try {
    void fetch("/api/pwa/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ type, detail, os: typeof navigator !== "undefined" ? navigator.platform : undefined }),
    }).catch(() => {});
  } catch {
    /* swallow */
  }
}

/** Reactive cart line count via the localStorage cart store. */
function useCartCount(): number {
  return useSyncExternalStore(
    subscribeCart,
    () => cartCount(),
    () => 0,
  );
}

/**
 * Bottom-anchored install banner. Mirrors WHAM:
 *   1. Shows ~5s into a visit (when installable and not installed).
 *   2. On dismissal it re-shows every 10s until the app is installed — the
 *      only state that permanently stops it. Adding to cart also re-surfaces it
 *      immediately if hidden.
 * The header download button is always an escape hatch. Suppressed on admin,
 * on checkout (except the success page), and while the chat panel is open.
 */
export function PwaInstallPrompt() {
  const pathname = usePathname();
  const chatOpen = useChatPanelOpen();
  const { enabled: rewardEnabled, pct: rewardPct, code: rewardCode } = useDiscountRates();
  const installed = usePwaStore((s) => s.installed);
  const isIos = usePwaStore((s) => s.isIos);
  const isInApp = usePwaStore((s) => s.isInApp);
  const deferred = usePwaStore((s) => s.deferred);
  const setDeferred = usePwaStore((s) => s.setDeferred);
  const setInstalled = usePwaStore((s) => s.setInstalled);
  const setIsIos = usePwaStore((s) => s.setIsIos);
  const setIsInApp = usePwaStore((s) => s.setIsInApp);
  const openIosGuide = usePwaStore((s) => s.openIosGuide);

  const [visible, setVisible] = useState(false);

  const onSuccess = pathname?.startsWith("/checkout/success") ?? false;
  const isAdminRoute =
    (pathname?.startsWith("/admin") ?? false) ||
    ((pathname?.startsWith("/checkout") ?? false) && !onSuccess);
  const placement = onSuccess ? "success" : "browse";
  const shownLogged = useRef<Set<string>>(new Set());
  // Opening the iPhone guide hides the banner; keep it away for a minute.
  const pausedUntil = useRef(0);

  // Detect installed / iOS state on mount + wire the global install listeners.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (checkStandalone()) {
      markInstalledLocal();
      setInstalled(true);
      // Standalone open = heartbeat for the admin's "still installed" view.
      // Once per 12h is plenty; every open would be a request for nothing.
      try {
        const last = Number(localStorage.getItem("amp_pwa_beat") || "0");
        if (Date.now() - last > 12 * 3600 * 1000) {
          localStorage.setItem("amp_pwa_beat", String(Date.now()));
          logEvent("installed", "standalone");
        }
      } catch {
        logEvent("installed", "standalone");
      }
      return;
    }
    if (isInstalledLocal()) setInstalled(true);
    setIsIos(checkIos());
    setIsInApp(isInAppBrowser());

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as DeferredPrompt);
      // Getting beforeinstallprompt means the app is NOT installed — clear any
      // stale flag (they removed it) and bring the install affordances back.
      if (isInstalledLocal()) {
        clearInstalledLocal();
        setInstalled(false);
        logEvent("uninstalled");
      }
    };
    const onInstalled = () => {
      markInstalledLocal();
      setInstalled(true);
      setDeferred(null);
      setVisible(false);
      logEvent("installed", "appinstalled");
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [setDeferred, setInstalled, setIsIos, setIsInApp]);

  // Re-surface on a cart add if currently hidden (they've shown intent to buy).
  const cartN = useCartCount();
  const lastCartN = useRef(cartN);
  useEffect(() => {
    const grew = cartN > lastCartN.current;
    lastCartN.current = cartN;
    if (!grew || isAdminRoute) return;
    const t = window.setTimeout(() => {
      if (!usePwaStore.getState().installed && (usePwaStore.getState().deferred || usePwaStore.getState().isIos)) {
        setVisible(true);
      }
    }, 2500);
    return () => window.clearTimeout(t);
  }, [cartN, isAdminRoute]);

  // One funnel "shown" per placement per visit.
  useEffect(() => {
    if (!visible || isAdminRoute || installed) return;
    if (shownLogged.current.has(placement)) return;
    shownLogged.current.add(placement);
    logEvent("prompt_shown", placement);
  }, [visible, isAdminRoute, installed, placement]);

  // First show ~5s into the visit.
  useEffect(() => {
    if (isAdminRoute || installed) {
      setVisible(false);
      return;
    }
    if (!deferred && !isIos) {
      setVisible(false);
      return;
    }
    if (visible) return;
    const delay = Math.max(FIRST_SHOW_MS, pausedUntil.current - Date.now());
    const t = window.setTimeout(() => setVisible(true), delay);
    return () => window.clearTimeout(t);
  }, [installed, deferred, isIos, isAdminRoute, visible]);

  function dismiss() {
    setVisible(false);
    logEvent("prompt_dismissed", placement);
    if (installed) return;
    // Persistent: bring it back every 10s until they install.
    window.setTimeout(() => {
      const s = usePwaStore.getState();
      if (!s.installed && (s.deferred || s.isIos)) setVisible(true);
    }, REAPPEAR_MS);
  }

  async function install() {
    if (!deferred) return;
    try {
      await deferred.prompt();
      const r = await deferred.userChoice;
      if (r.outcome === "accepted") {
        logEvent("prompt_accepted", placement);
        logEvent("installed", "prompt");
        setVisible(false);
        toast.success(rewardEnabled ? `${rewardCode} — your ${rewardPct}% off code` : `${SITE.shortName} app installed`, {
          description: rewardEnabled
            ? `Use ${rewardCode} at checkout for ${rewardPct}% off every order.`
            : "Faster access, instant drop alerts and order tracking.",
          duration: 8000,
        });
      } else {
        dismiss();
      }
    } catch {
      dismiss();
    } finally {
      setDeferred(null);
    }
  }

  if (isAdminRoute || installed || !visible) return null;
  if (chatOpen) return null;

  const mode: "native" | "ios" = deferred ? "native" : "ios";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-3 sm:bottom-6">
      <div className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-2xl ring-1 ring-black/5">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          {mode === "ios" ? <Share className="size-5" /> : <Download className="size-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">
            {onSuccess ? (
              <>Track this order in the {SITE.shortName} app</>
            ) : rewardEnabled ? (
              <>
                Get the {SITE.shortName} app — save{" "}
                <span className="text-primary">{rewardPct}% on every order</span>
              </>
            ) : (
              <>
                Get the {SITE.shortName} app — <span className="text-primary">faster access &amp; drop alerts</span>
              </>
            )}
          </p>
          {mode === "ios" && isInApp ? (
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              You&rsquo;re in an in-app browser — tap <span className="font-bold">•••</span> and choose{" "}
              <span className="font-semibold">&ldquo;Open in Safari&rdquo;</span>, then add {SITE.shortName} to your
              Home Screen{rewardEnabled ? ` for ${rewardPct}% off every order` : " for faster access"}.
            </p>
          ) : mode === "ios" ? (
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Add it to your Home Screen in 3 taps.
              {rewardEnabled ? <> We&rsquo;ll show you your code after install.</> : null}
            </p>
          ) : (
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {rewardEnabled
                ? "One-tap install, instant drop alerts, and an app-only coupon after you’re in."
                : "One-tap install, instant drop alerts and faster checkout."}
            </p>
          )}
          {mode === "ios" ? (
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  logEvent("ios_guide_opened", placement);
                  pausedUntil.current = Date.now() + 60_000;
                  setVisible(false);
                  openIosGuide();
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <Share className="size-3.5" /> Show me how
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="rounded-full px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground"
              >
                Not now
              </button>
            </div>
          ) : (
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={install}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <Download className="size-3.5" /> Install
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="rounded-full px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground"
              >
                Not now
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss install prompt"
          className="shrink-0 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
