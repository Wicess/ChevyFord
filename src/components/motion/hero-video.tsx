"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Props = {
  /** Candidate clips; one is chosen at random per load. */
  sources: string[];
  className?: string;
};

/**
 * Mobile-only cinematic video wash behind the hero headline. The static
 * hero-muscle.webp underneath stays the LCP + poster, so this never delays
 * first paint — it fades in on top once a clip is actually playing.
 *
 * Cost / performance discipline:
 * - One random clip per load (both are wired in) → a single ~3 MB download,
 *   not both.
 * - Never loaded on desktop (the static image is the desktop hero).
 * - Bows out entirely under prefers-reduced-motion, Save-Data, or a 2G-class
 *   connection — the poster image simply stays.
 */
export function HeroVideo({ sources, className }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  // Decide — on the client, on mobile only — whether to load a clip at all.
  useEffect(() => {
    if (!sources.length) return;
    if (!window.matchMedia("(max-width: 767px)").matches) return; // desktop: skip
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
      .connection;
    if (conn?.saveData) return;
    if (conn?.effectiveType && /(^|-)2g$/.test(conn.effectiveType)) return;
    setSrc(sources[Math.floor(Math.random() * sources.length)]);
  }, [sources]);

  // Autoplay (muted, inline) once the source is set; reveal on first frame.
  useEffect(() => {
    const v = ref.current;
    if (!v || !src) return;
    v.muted = true;
    const onPlaying = () => setReady(true);
    v.addEventListener("playing", onPlaying);
    const p = v.play();
    if (p && typeof p.catch === "function") p.catch(() => {/* autoplay blocked — poster stays */});
    return () => v.removeEventListener("playing", onPlaying);
  }, [src]);

  if (!src) return null;

  return (
    <video
      ref={ref}
      src={src}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden
      tabIndex={-1}
      className={cn(
        "transition-opacity duration-700 ease-out",
        ready ? "opacity-60 dark:opacity-70" : "opacity-0",
        className,
      )}
    />
  );
}
