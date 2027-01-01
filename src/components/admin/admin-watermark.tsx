"use client";

import { motion, useReducedMotion } from "framer-motion";

/**
 * Large semi-transparent "W!C3" watermark that floats behind admin content on
 * every page — drifts slowly with a tiny sway. Faint enough not to interfere
 * with dashboard work.
 *
 * Hidden below `md` so it never crowds phone screens, still under
 * prefers-reduced-motion, and pointer-events-none so clicks pass through.
 */
export function AdminWatermark() {
  const reduce = useReducedMotion();

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-y-0 right-0 left-0 z-0 hidden overflow-hidden md:block lg:left-64"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(0,0,0,0.025)_100%)]" />

      <motion.div
        className="absolute left-1/2 top-1/2 select-none"
        style={{ transformOrigin: "center" }}
        animate={
          reduce
            ? {}
            : {
                x: ["-58%", "-42%", "-58%"],
                y: ["-52%", "-48%", "-52%"],
                rotate: [-3, 3, -3],
              }
        }
        transition={{ duration: 28, repeat: Infinity, ease: "easeInOut" }}
      >
        <span
          className="block font-display leading-none tracking-tight"
          style={{
            fontSize: "clamp(10rem, 28vw, 24rem)",
            color: "rgba(15, 15, 20, 0.045)",
            textShadow: "0 1px 0 rgba(255,255,255,0.5), 0 2px 6px rgba(0,0,0,0.04)",
            fontWeight: 900,
          }}
        >
          W<span style={{ color: "rgba(200, 16, 46, 0.16)" }}>!</span>C3
        </span>
      </motion.div>
    </div>
  );
}
