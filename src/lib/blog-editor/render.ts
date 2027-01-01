// TipTap v3 splits the HTML renderer into browser vs server entry
// points. The default `@tiptap/html` import throws "generateHTML can
// only be used in a browser environment" when called from Node — the
// server entry uses a pure ProseMirror traversal that doesn't need a
// DOM. Always use this on the server (admin save, seed scripts, etc).
import { generateHTML } from "@tiptap/html/server";
import type { JSONContent } from "@tiptap/react";
import { renderExtensions } from "./extensions";

/**
 * Render a TipTap JSON document to HTML for SSR. Called once on save by
 * the admin API so the rendered HTML is stored alongside the JSON — the
 * public-facing pages can then ship pure HTML without dragging the
 * TipTap runtime into the bundle.
 *
 * Defensive: empty / malformed docs render to an empty string instead
 * of throwing, so a half-saved draft can never crash a page.
 */
export function renderBlogBody(json: unknown): string {
  if (!json || typeof json !== "object") return "";
  try {
    return generateHTML(json as JSONContent, renderExtensions);
  } catch (err) {
    // Log the failure so a save can't silently lose the body. Calling
    // code still receives "" as before so the surrounding flow doesn't
    // crash on a malformed draft.
    console.error("[renderBlogBody] generateHTML failed:", err);
    return "";
  }
}

/**
 * Walk a TipTap document and emit the plain-text contents, joined with
 * single spaces. Used for word-count, reading-time estimation, and
 * auto-generating excerpt previews when the author hasn't set one.
 */
export function tiptapToPlainText(json: unknown): string {
  if (!json || typeof json !== "object") return "";
  const out: string[] = [];
  function walk(node: unknown) {
    if (!node || typeof node !== "object") return;
    const n = node as { type?: string; text?: string; content?: unknown[] };
    if (typeof n.text === "string") out.push(n.text);
    if (Array.isArray(n.content)) for (const c of n.content) walk(c);
  }
  walk(json);
  return out.join(" ").replace(/\s+/g, " ").trim();
}

export function countWords(plainText: string): number {
  if (!plainText) return 0;
  return plainText.split(/\s+/).filter(Boolean).length;
}

/** Industry standard: ~200 wpm for general non-fiction. Rounded up to 1 min minimum. */
export function readingMinutes(wordCount: number): number {
  return Math.max(1, Math.ceil(wordCount / 200));
}
