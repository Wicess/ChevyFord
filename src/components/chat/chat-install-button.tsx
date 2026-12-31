"use client";

import { Download } from "lucide-react";
import { toast } from "sonner";
import { usePwaStore } from "@/stores/pwa-store";
import { SITE } from "@/lib/constants";

/**
 * "Get app" pill for the chat header. Someone chatting is the warmest visitor
 * the shop has — the app is what lets the owner's replies reach them as push
 * after they leave the page, so the install offer sits right in the chat bar.
 *
 * Same rules as the header button (reuses the store's triggerInstall): hidden
 * once installed, and hidden where the platform offers no install path. Android/
 * Chrome gets the native dialog in one tap; iPhone gets the Add-to-Home-Screen
 * guide (it renders above the chat, z-70).
 */
export function ChatInstallButton() {
  const installed = usePwaStore((s) => s.installed);
  const deferred = usePwaStore((s) => s.deferred);
  const isIos = usePwaStore((s) => s.isIos);
  const triggerInstall = usePwaStore((s) => s.triggerInstall);

  if (installed) return null;
  if (!deferred && !isIos) return null;

  return (
    <button
      type="button"
      onClick={async () => {
        const result = await triggerInstall();
        if (result === "accepted") toast.success(`Installing the ${SITE.shortName} app…`);
      }}
      aria-label={`Install the ${SITE.shortName} app`}
      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-primary pl-2.5 pr-3 text-[12px] font-bold text-primary-foreground shadow-sm transition-all duration-150 hover:opacity-90 active:scale-95"
    >
      <Download className="size-3.5" strokeWidth={2.5} />
      <span className="whitespace-nowrap">Get app</span>
    </button>
  );
}
