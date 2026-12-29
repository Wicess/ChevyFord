"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Cold-smoke display heading. The bold letters stay crisp and keep their
 * colour (white + a torch-red accent segment), each gently breathing in place,
 * while two staggered, blurred clones rise and dissipate behind them like cool
 * vapour coming off the type. Transform/opacity/filter only (GPU), and fully
 * frozen under reduced-motion (the clones simply never appear).
 */
export type VaporSegment = { text: string; accent?: boolean };

function Letters({ lines, smoke }: { lines: VaporSegment[][]; smoke?: boolean }) {
  let n = 0;
  return (
    <>
      {lines.map((line, li) => (
        <span key={li} className="block">
          {line.map((seg, si) => {
            // Split on spaces, keeping them, so lines only ever break between
            // whole words (each word is an inline-block of animated letters).
            const tokens = seg.text.split(/(\s+)/);
            return (
              <span key={si} className={cn(!smoke && seg.accent && "text-primary")}>
                {tokens.map((tok, ti) => {
                  if (tok === "") return null;
                  if (/^\s+$/.test(tok)) return <React.Fragment key={ti}> </React.Fragment>;
                  return (
                    <span key={ti} className="inline-block whitespace-nowrap">
                      {Array.from(tok).map((ch, ci) => {
                        const delay = smoke ? 0 : (n++ * 55) % 1600;
                        return (
                          <span
                            key={ci}
                            className={smoke ? "inline-block" : "vapor-letter"}
                            style={
                              smoke
                                ? undefined
                                : ({ "--d": `${delay}ms` } as React.CSSProperties)
                            }
                          >
                            {ch}
                          </span>
                        );
                      })}
                    </span>
                  );
                })}
              </span>
            );
          })}
        </span>
      ))}
    </>
  );
}

export function VaporHeading({
  lines,
  className,
}: {
  lines: VaporSegment[][];
  className?: string;
}) {
  return (
    <h2
      className={cn(
        "vapor-heading relative font-display font-bold uppercase leading-[0.86] tracking-tight",
        className,
      )}
    >
      <span className="vapor-smoke vapor-smoke--a" aria-hidden>
        <Letters lines={lines} smoke />
      </span>
      <span className="vapor-smoke vapor-smoke--b" aria-hidden>
        <Letters lines={lines} smoke />
      </span>
      <span className="relative z-10 block text-[var(--c-ink)]">
        <Letters lines={lines} />
      </span>
    </h2>
  );
}
