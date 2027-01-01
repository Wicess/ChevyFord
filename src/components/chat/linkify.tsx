import type { ReactNode } from "react";

/**
 * Render chat text with URLs turned into clickable links, safely (no HTML
 * injection — we split on a URL regex and only ever emit text nodes + anchors).
 * Used by both the customer widget and the admin inbox so a link pasted into
 * chat is tappable straight from the bubble.
 */

// Matches http(s):// links and bare www. links, stopping before trailing
// punctuation so "visit https://x.com." doesn't swallow the period.
const URL_RE = /((?:https?:\/\/|www\.)[^\s<]+[^\s<.,!?)"']|(?:https?:\/\/|www\.)[^\s<]+)/gi;

export function Linkify({
  children,
  onOpen,
}: {
  children: string;
  /** Customer side only: fired when a link is opened (owner "link opened" mark). */
  onOpen?: () => void;
}): ReactNode {
  const text = children ?? "";
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(URL_RE)) {
    const raw = match[0];
    const start = match.index ?? 0;
    if (start > last) out.push(text.slice(last, start));
    const href = raw.startsWith("http") ? raw : `https://${raw}`;
    out.push(
      <a
        key={`lnk-${key++}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium underline decoration-1 underline-offset-2 hover:opacity-80"
        onClick={(e) => {
          e.stopPropagation();
          onOpen?.();
        }}
      >
        {raw}
      </a>,
    );
    last = start + raw.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
