"use client";

import * as React from "react";
import { Download, Share, Plus, X } from "lucide-react";

/**
 * "Install app" affordance for both platforms:
 *  - Android / Chrome / Edge: captures `beforeinstallprompt` and installs
 *    instantly on click (native prompt).
 *  - iOS Safari: the event never fires (A2HS is manual), so the button opens a
 *    tiny card with the Share → Add to Home Screen steps.
 * Renders nothing when already installed/standalone, or on iOS once dismissed.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isIOS() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const iDevice = /iPad|iPhone|iPod/.test(ua);
  // iPadOS 13+ reports as Mac; detect touch Macs too.
  const iPadOS = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return iDevice || iPadOS;
}

export function InstallPWA({ className }: { className?: string }) {
  const [deferred, setDeferred] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = React.useState(false);
  const [showIosHelp, setShowIosHelp] = React.useState(false);

  React.useEffect(() => {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return;

    if (isIOS()) setIos(true);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferred(null);
      setIos(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const installable = Boolean(deferred) || ios;
  if (!installable) return null;

  const btnClass =
    className ??
    "inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-primary transition-colors duration-200 hover:bg-primary/20";

  async function onClick() {
    if (deferred) {
      await deferred.prompt();
      await deferred.userChoice;
      setDeferred(null);
      return;
    }
    setShowIosHelp((v) => !v);
  }

  return (
    <div className="relative inline-block">
      <button type="button" onClick={onClick} className={btnClass} aria-expanded={ios ? showIosHelp : undefined}>
        <Download className="h-4 w-4" strokeWidth={2} />
        Install the app
      </button>

      {ios && showIosHelp && (
        <div className="absolute bottom-full left-0 z-20 mb-2 w-64 rounded-xl border border-white/12 bg-[#12151b] p-4 text-left shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)]">
          <button
            type="button"
            onClick={() => setShowIosHelp(false)}
            aria-label="Close"
            className="absolute right-2 top-2 text-white/40 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">Install on iPhone</p>
          <ol className="mt-2 space-y-2 text-xs leading-relaxed text-white/75">
            <li className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-white/10"><Share className="h-3 w-3" /></span>
              Tap the <strong className="font-semibold text-white">Share</strong> button
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-white/10"><Plus className="h-3 w-3" /></span>
              Choose <strong className="font-semibold text-white">Add to Home Screen</strong>
            </li>
          </ol>
        </div>
      )}
    </div>
  );
}
