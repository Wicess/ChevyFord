"use client";

import { create } from "zustand";

/**
 * Shared "is the chat panel open?" flag. The storefront chat widget owns its
 * own open state locally; it mirrors that here so the bottom-anchored PWA
 * prompts can hide while the chat is open (they'd otherwise cover the message
 * box). Mirrors WHAM's useChatPanelOpen.
 */
type ChatUiState = {
  open: boolean;
  setOpen: (v: boolean) => void;
  /** A full-screen overlay (e.g. the newsletter/subscribe modal) is open. The
   *  bottom-anchored install & notification prompts hide while it is, so they
   *  never sit behind or fight a blocking modal. */
  overlayOpen: boolean;
  setOverlayOpen: (v: boolean) => void;
};

export const useChatUiStore = create<ChatUiState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  overlayOpen: false,
  setOverlayOpen: (overlayOpen) => set({ overlayOpen }),
}));

/** True while the chat panel OR a blocking overlay (subscribe modal) is open —
 *  the signal the bottom prompts use to step aside. */
export function useChatPanelOpen(): boolean {
  return useChatUiStore((s) => s.open || s.overlayOpen);
}
