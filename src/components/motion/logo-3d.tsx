"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * The AMP shield as a cinematic hero centerpiece — presented as a machined
 * emblem sitting in 3D space. No spin: it holds a premium perspective, bobs on a
 * slow idle float, and tilts toward the pointer (parallax) with a torch glow
 * that drifts under it. HUD-style corner brackets frame the badge for depth.
 * Pure CSS transform; GPU-only. Reduced-motion freezes the float + tilt.
 */
export function Logo3D({ className }: { className?: string }) {
  const wrap = React.useRef<HTMLDivElement>(null);

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = wrap.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--tiltX", `${(-py * 15).toFixed(2)}deg`);
    el.style.setProperty("--tiltY", `${(px * 18).toFixed(2)}deg`);
    el.style.setProperty("--glowX", `${(px * 26).toFixed(1)}px`);
    el.style.setProperty("--glowY", `${(py * 26).toFixed(1)}px`);
  }

  function reset() {
    const el = wrap.current;
    if (!el) return;
    el.style.setProperty("--tiltX", "0deg");
    el.style.setProperty("--tiltY", "0deg");
    el.style.setProperty("--glowX", "0px");
    el.style.setProperty("--glowY", "0px");
  }

  return (
    <div
      ref={wrap}
      className={cn("logo3d-wrap", className)}
      onPointerMove={onMove}
      onPointerLeave={reset}
    >
      <div className="logo3d-glow" aria-hidden />
      <div className="logo3d-stage">
        <span className="logo3d-corner logo3d-corner--tl" aria-hidden />
        <span className="logo3d-corner logo3d-corner--tr" aria-hidden />
        <span className="logo3d-corner logo3d-corner--bl" aria-hidden />
        <span className="logo3d-corner logo3d-corner--br" aria-hidden />
        <div className="logo3d-plate">
          <Image
            src="/brand/amp-shield.webp"
            alt="AMP — American Muscle Parts Direct"
            width={520}
            height={456}
            priority
            sizes="(max-width:1024px) 60vw, 440px"
            className="logo3d-img"
          />
          <span className="logo3d-sheen" aria-hidden />
        </div>
      </div>
    </div>
  );
}
