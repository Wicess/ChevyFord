"use client";

import { create } from "zustand";

export type DeferredPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

type PwaState = {
  /** Native install event captured from `beforeinstallprompt`. */
  deferred: DeferredPrompt | null;
  /** App is running in standalone mode (already installed). */
  installed: boolean;
  /** iOS Safari — no `beforeinstallprompt`, needs manual instructions. */
  isIos: boolean;
  /** Inside an in-app webview (Instagram/TikTok/etc.) where A2HS is impossible —
   *  the visitor must reopen in Safari before they can install. */
  isInApp: boolean;
  /** Visibility for the iOS instructions modal (opened by the header button). */
  iosGuideOpen: boolean;

  setDeferred: (e: DeferredPrompt | null) => void;
  setInstalled: (v: boolean) => void;
  setIsIos: (v: boolean) => void;
  setIsInApp: (v: boolean) => void;
  openIosGuide: () => void;
  closeIosGuide: () => void;
  /** Programmatically trigger install. Returns the outcome string. */
  triggerInstall: () => Promise<"accepted" | "dismissed" | "ios" | "unavailable">;
};

export const usePwaStore = create<PwaState>((set, get) => ({
  deferred: null,
  installed: false,
  isIos: false,
  isInApp: false,
  iosGuideOpen: false,

  setDeferred: (deferred) => set({ deferred }),
  setInstalled: (installed) => set({ installed }),
  setIsIos: (isIos) => set({ isIos }),
  setIsInApp: (isInApp) => set({ isInApp }),
  openIosGuide: () => set({ iosGuideOpen: true }),
  closeIosGuide: () => set({ iosGuideOpen: false }),

  async triggerInstall() {
    const s = get();
    if (s.installed) return "unavailable";
    // Android / Chrome path — fire the native prompt.
    if (s.deferred) {
      try {
        await s.deferred.prompt();
        const r = await s.deferred.userChoice;
        set({ deferred: null });
        return r.outcome;
      } catch {
        return "dismissed";
      }
    }
    // iOS Safari — no native prompt. Open our guide instead.
    if (s.isIos) {
      set({ iosGuideOpen: true });
      return "ios";
    }
    return "unavailable";
  },
}));
