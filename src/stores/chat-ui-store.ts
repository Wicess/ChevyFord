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
};

export const useChatUiStore = create<ChatUiState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));

/** Convenience selector for the prompts. */
export function useChatPanelOpen(): boolean {
  return useChatUiStore((s) => s.open);
}
