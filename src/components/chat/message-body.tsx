"use client";

import { useState, type ReactNode } from "react";
import { Copy, Check } from "lucide-react";
import { Linkify } from "./linkify";

/**
 * Chat message renderer (ported from WHAM): turns URLs into links AND turns
 * `[[copy:VALUE]]` tokens into tap-to-copy chips. The Bitcoin payment message
 * uses the copy token so a buyer taps the wallet address and has it on their
 * clipboard — a wallet address must never be hand-typed.
 */

const COPY_RE = /\[\[copy:([^\]]+)\]\]/g;

/** A message that is ONLY a `[[review:TOKEN]]` is the post-payment rating card. */
const REVIEW_RE = /^\[\[review:([A-Za-z0-9_.-]+)\]\]$/;
export function reviewCardToken(body: string | null | undefined): string | null {
  return (body ?? "").trim().match(REVIEW_RE)?.[1] ?? null;
}

/**
 * Bare Bitcoin addresses (base58 `1…`/`3…` or bech32 `bc1…`) pasted into a
 * message by hand get the same chip as an explicit token. Tight patterns
 * (fixed prefixes, alphabet, length bounds) so ordinary words never match.
 */
const BTC_RE = /\b(bc1[ac-hj-np-z02-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})\b/g;

/** "copy" = something was copied out of the message; "link" = a link was opened. */
export type EngageKind = "copy" | "link";

function CopyChip({ value, onCopied }: { value: string; onCopied?: () => void }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async (e) => {
        e.stopPropagation();
        try {
          await navigator.clipboard.writeText(value);
          onCopied?.();
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked — nothing we can do */
        }
      }}
      title="Tap to copy"
      className="mx-0.5 inline-flex max-w-full items-center gap-1.5 rounded-md border border-current/25 bg-black/5 px-2 py-0.5 align-middle font-mono text-[13px] font-semibold transition-colors hover:bg-black/10"
    >
      <span className="truncate">{value}</span>
      {done ? <Check className="size-3.5 shrink-0" /> : <Copy className="size-3.5 shrink-0 opacity-70" />}
    </button>
  );
}

function renderPlain(text: string, keyBase: string, onEngage?: (k: EngageKind) => void): ReactNode[] {
  const onOpen = onEngage ? () => onEngage("link") : undefined;
  const onCopied = onEngage ? () => onEngage("copy") : undefined;
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of text.matchAll(BTC_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(<Linkify key={`${keyBase}t${k++}`} onOpen={onOpen}>{text.slice(last, idx)}</Linkify>);
    out.push(<CopyChip key={`${keyBase}b${k++}`} value={m[0]} onCopied={onCopied} />);
    last = idx + m[0].length;
  }
  if (last < text.length) out.push(<Linkify key={`${keyBase}t${k++}`} onOpen={onOpen}>{text.slice(last)}</Linkify>);
  return out;
}

/**
 * `onEngage` is passed ONLY by the customer's chat, for shop messages: it
 * reports a copy-chip tap or a link open so the owner's inbox can recolor that
 * bubble. The admin inbox omits it, so the owner's own copies never count.
 */
export function MessageBody({ body, onEngage }: { body: string; onEngage?: (k: EngageKind) => void }) {
  // The customer widget renders the real card before reaching here; the admin
  // inbox (and anywhere else) gets a readable line instead of the raw token.
  if (reviewCardToken(body)) return <>⭐ Rating card sent — the customer rates their order here</>;
  const text = body ?? "";
  const parts: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of text.matchAll(COPY_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) parts.push(...renderPlain(text.slice(last, idx), `s${key++}`, onEngage));
    parts.push(<CopyChip key={`c${key++}`} value={m[1].trim()} onCopied={onEngage ? () => onEngage("copy") : undefined} />);
    last = idx + m[0].length;
  }
  if (last < text.length) parts.push(...renderPlain(text.slice(last), `s${key++}`, onEngage));
  return <>{parts}</>;
}

