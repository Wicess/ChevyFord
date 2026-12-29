"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Sun, Moon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Light/dark switch. Dark is the default; this just lets shoppers flip to the
 * premium light theme. Mount-guarded so the icon doesn't mismatch on hydration.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const isDark = mounted ? resolvedTheme === "dark" : true;

  return (
    <button
      type="button"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors",
        className,
      )}
    >
      <Sun className={cn("h-[1.15rem] w-[1.15rem] transition-all", isDark ? "scale-100 rotate-0" : "scale-0 -rotate-90 absolute")} />
      <Moon className={cn("h-[1.15rem] w-[1.15rem] transition-all", isDark ? "scale-0 rotate-90 absolute" : "scale-100 rotate-0")} />
    </button>
  );
}
