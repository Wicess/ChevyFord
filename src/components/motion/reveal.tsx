"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ElementType, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type RevealState = "idle" | "pending" | "in";

// Layout effect on the client (runs before paint → no flash), plain effect on
// the server (no-op) to avoid the SSR useLayoutEffect warning.
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Scroll-reveal wrapper — content is VISIBLE BY DEFAULT.
 *
 * The server renders no hidden state ("idle"), so the page never appears blank
 * if JS is slow or disabled. After mount we decide per element:
 *   - already in (or near) the viewport  → show immediately ("in"), no flash;
 *   - below the fold                      → hide ("pending"), then ease to "in"
 *                                           the first time it scrolls into view.
 * Because below-fold elements aren't visible yet, the brief idle→pending step
 * is never seen. Transform/opacity only (GPU); reduced-motion fully disables it.
 */
export function Reveal({
  children,
  as: Tag = "div",
  variant,
  delay = 0,
  once = true,
  className,
  ...rest
}: {
  children: ReactNode;
  as?: ElementType;
  variant?: "zoom" | "left" | "right";
  delay?: number;
  once?: boolean;
  className?: string;
} & React.HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement | null>(null);
  const [state, setState] = useState<RevealState>("idle");

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || typeof IntersectionObserver === "undefined") {
      setState("in");
      return;
    }

    // Elements at/above the fold at mount should appear instantly — never hide.
    const rect = el.getBoundingClientRect();
    const nearViewport = rect.top < window.innerHeight * 0.92 && rect.bottom > 0;
    if (nearViewport) {
      setState("in");
      return;
    }

    // Below the fold: hide now (unseen), animate in on scroll.
    setState("pending");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setState("in");
            if (once) io.disconnect();
          } else if (!once) {
            setState("pending");
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [once]);

  return (
    <Tag
      ref={ref}
      data-reveal={state}
      data-reveal-variant={variant}
      style={delay ? ({ "--reveal-delay": `${delay}ms` } as React.CSSProperties) : undefined}
      className={cn(className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}
