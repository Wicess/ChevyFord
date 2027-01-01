"use client";

import { motion, useReducedMotion } from "framer-motion";

/**
 * Admin footer developer signature — minimal typography with a pulsing status
 * dot. Uses this project's W!CE credit (mailto), not WHAM's wording.
 */
export function Wic3Signature() {
  const reduce = useReducedMotion();

  return (
    <footer className="relative z-10 mt-12 px-6 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto flex max-w-3xl items-center justify-center gap-3">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent via-zinc-300 to-zinc-300" />

        <a
          href="mailto:kenj52974@gmail.com"
          aria-label="Contact the developer, W!CE"
          className="inline-flex items-center gap-3 rounded-md px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-brand-torch"
        >
          <span className="text-[10px] font-bold uppercase tracking-[0.32em] text-zinc-400">
            Developed&nbsp;by
          </span>

          <span className="bg-[linear-gradient(110deg,#3a3f47_0%,#121418_40%,#c8102e_75%,#121418_100%)] bg-clip-text font-display text-xl leading-none tracking-wide text-transparent sm:text-2xl">
            W!CE
          </span>

          <span className="relative inline-flex">
            <span className="size-2 rounded-full bg-emerald-500" />
            {!reduce && (
              <motion.span
                aria-hidden
                className="absolute inset-0 rounded-full bg-emerald-500"
                animate={{ scale: [1, 2.4], opacity: [0.5, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
              />
            )}
          </span>
        </a>

        <span className="h-px flex-1 bg-gradient-to-l from-transparent via-zinc-300 to-zinc-300" />
      </div>
    </footer>
  );
}
