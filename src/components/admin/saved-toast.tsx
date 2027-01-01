"use client";

import { useEffect } from "react";
import { toast } from "sonner";

/**
 * Shows a "Saved" toast once after an editor redirects back to a list, then
 * strips the `saved` param so a refresh doesn't repeat it. A toast (WHAM
 * behaviour) rather than an inline banner, because the list restores its
 * scroll position and a banner at the top would be off-screen.
 */
export function SavedToast({ name }: { name?: string }) {
  useEffect(() => {
    if (!name) return;
    toast.success(`Saved “${name}”`);
    const url = new URL(window.location.href);
    url.searchParams.delete("saved");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [name]);
  return null;
}
