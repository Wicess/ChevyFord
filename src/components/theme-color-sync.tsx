"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

/**
 * Keeps the mobile browser chrome (Android: the top status-bar tint and the
 * bottom toolbar; `<meta name="theme-color">`) in step with the app's ACTUAL
 * theme. The site forces its own theme (next-themes, `enableSystem={false}`),
 * so a static `prefers-color-scheme` theme-color would mismatch the status bar
 * whenever the OS scheme and the chosen theme disagree. We set it from the
 * resolved theme instead, matching the page canvas (`--c-bg`).
 */
const CANVAS = {
  dark: "#0a0b0d",
  light: "#e9ebef",
} as const;

export function ThemeColorSync() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const color = resolvedTheme === "light" ? CANVAS.light : CANVAS.dark;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", color);
  }, [resolvedTheme]);

  return null;
}
