"use client";

import { useEffect } from "react";

/**
 * Keeps a chat sized to the space the keyboard actually leaves.
 *
 * `100svh` is a FIXED value — the smallest the viewport gets from browser
 * chrome collapsing — and it knows nothing about a software keyboard. So when
 * the keyboard opens, the layout keeps its full height, the browser scrolls the
 * focused input into view, and the conversation slides off the top: the
 * composer ends up marooned mid-screen with blank space above it. That is
 * exactly the reported bug.
 *
 * visualViewport reports the real visible rectangle, keyboard included. This
 * publishes it as `--app-vh` so the chat can be laid out against what the user
 * can actually see. Set on documentElement rather than passed through React so
 * a resize costs one style write, not a re-render of the message list on every
 * keyboard animation frame.
 */
export function useViewportHeight() {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;

    const apply = () => {
      const h = vv?.height ?? window.innerHeight;
      root.style.setProperty("--app-vh", `${Math.round(h)}px`);
      // The keyboard also OFFSETS the viewport; without this the composer sits
      // under it on iOS even when the height is right.
      root.style.setProperty("--app-vv-top", `${Math.round(vv?.offsetTop ?? 0)}px`);
    };

    apply();
    vv?.addEventListener("resize", apply);
    vv?.addEventListener("scroll", apply);
    window.addEventListener("orientationchange", apply);
    return () => {
      vv?.removeEventListener("resize", apply);
      vv?.removeEventListener("scroll", apply);
      window.removeEventListener("orientationchange", apply);
      root.style.removeProperty("--app-vh");
      root.style.removeProperty("--app-vv-top");
    };
  }, []);
}
