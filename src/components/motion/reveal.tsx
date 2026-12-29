"use client";

import { useEffect, useRef, useState, type ElementType, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Scroll-reveal wrapper. Starts its content hidden+offset (via the [data-reveal]
 * CSS in globals.css) and eases it in the first time it scrolls into view —
 * fade + slide by default, or a zoom / left / right variant. `delay` staggers
 * siblings; `once` (default) means it never re-hides. Transform/opacity only, so
 * it's GPU-cheap, and globals.css fully disables it under reduced-motion.
 *
 * Renders as a plain element (no wrapper div needed) via the `as` prop, so it
 * drops into grids and flex rows without breaking layout.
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
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setShown(true);
            if (once) io.disconnect();
          } else if (!once) {
            setShown(false);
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
      data-reveal={shown ? "in" : "out"}
      data-reveal-variant={variant}
      style={delay ? ({ "--reveal-delay": `${delay}ms` } as React.CSSProperties) : undefined}
      className={cn(className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}
