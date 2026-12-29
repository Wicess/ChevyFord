"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * The AMP shield as a cinematic hero centerpiece: a continuous slow 3D spin
 * (rotateY) that the pointer can tilt (parallax) and that speeds up on hover.
 * Pure CSS transform + a torch-red glow halo; GPU-only. Under reduced-motion
 * the global stylesheet freezes the spin and the tilt transition.
 */
export function Logo3D({ className }: { className?: string }) {
  const stage = React.useRef<HTMLDivElement>(null);

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = stage.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--tiltX", `${(-py * 16).toFixed(2)}deg`);
    el.style.setProperty("--tiltY", `${(px * 16).toFixed(2)}deg`);
  }

  function reset() {
    const el = stage.current;
    if (!el) return;
    el.style.setProperty("--tiltX", "0deg");
    el.style.setProperty("--tiltY", "0deg");
  }

  return (
    <div
      className={cn("logo3d-wrap", className)}
      onPointerMove={onMove}
      onPointerLeave={reset}
    >
      <div className="logo3d-glow" aria-hidden />
      <div ref={stage} className="logo3d-stage">
        {/* Double-sided badge: the back face is the same art pre-rotated 180°,
            so the shield reads "AMP" the right way round through the whole spin. */}
        <div className="logo3d-spin relative">
          <Image
            src="/brand/amp-shield.webp"
            alt="AMP — American Muscle Parts Direct"
            width={520}
            height={456}
            priority
            sizes="(max-width:1024px) 60vw, 440px"
            className="logo3d-img w-full [backface-visibility:hidden]"
          />
          <Image
            src="/brand/amp-shield.webp"
            alt=""
            aria-hidden
            width={520}
            height={456}
            sizes="(max-width:1024px) 60vw, 440px"
            className="logo3d-img absolute inset-0 w-full [transform:rotateY(180deg)] [backface-visibility:hidden]"
          />
        </div>
      </div>
    </div>
  );
}
