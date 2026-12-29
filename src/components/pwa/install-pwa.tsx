"use client";

import * as React from "react";
import { Download } from "lucide-react";

/**
 * "Install app" affordance. Captures the browser's `beforeinstallprompt`
 * (Chrome / Edge / Android) and renders a button only when the app is actually
 * installable and not already running standalone. iOS Safari doesn't fire the
 * event (A2HS is manual there), so the button simply stays hidden — no broken
 * control. Renders nothing until installable, so it's safe anywhere.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallPWA({ className }: { className?: string }) {
  const [deferred, setDeferred] = React.useState<BeforeInstallPromptEvent | null>(null);

  React.useEffect(() => {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      // iOS Safari standalone flag
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return;

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDeferred(null);

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!deferred) return null;

  return (
    <button
      type="button"
      onClick={async () => {
        await deferred.prompt();
        await deferred.userChoice;
        setDeferred(null);
      }}
      className={
        className ??
        "inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-primary transition-colors duration-200 hover:bg-primary/20"
      }
    >
      <Download className="h-4 w-4" strokeWidth={2} />
      Install the app
    </button>
  );
}
