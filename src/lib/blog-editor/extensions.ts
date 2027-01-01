import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import Youtube from "@tiptap/extension-youtube";
import CharacterCount from "@tiptap/extension-character-count";
import { TableKit } from "@tiptap/extension-table";

/**
 * Shared TipTap schema definition. The exact same extension array drives
 * both the in-browser editor (admin authoring) and the server-side
 * HTML renderer (SSR / SEO), so what an author sees is byte-for-byte
 * what gets indexed and served to readers.
 *
 * Keep this list stable — changing it without a content migration would
 * silently strip nodes/marks from existing post bodies.
 */
export const editorExtensions = [
  StarterKit.configure({
    heading: { levels: [2, 3, 4] },
    bulletList: { keepMarks: true, keepAttributes: true },
    orderedList: { keepMarks: true, keepAttributes: true },
    blockquote: { HTMLAttributes: { class: "blog-quote" } },
    codeBlock: { HTMLAttributes: { class: "blog-codeblock" } },
    horizontalRule: { HTMLAttributes: { class: "blog-rule" } },
    // StarterKit v3 ships Link built-in; we add our own customized
    // Link extension below, so disable the StarterKit copy to avoid
    // a runtime duplicate-extension warning that intermittently
    // breaks server-side generateHTML calls.
    link: false,
  }),
  Image.configure({
    inline: false,
    allowBase64: false,
    // Lazy + async decode: posts can carry several full-width photos, and on
    // a phone only the first is on screen — the rest shouldn't compete with it.
    HTMLAttributes: { class: "blog-image", loading: "lazy", decoding: "async" },
  }),
  Link.configure({
    openOnClick: false,
    autolink: true,
    HTMLAttributes: { rel: "noopener noreferrer", class: "blog-link" },
  }),
  Placeholder.configure({
    placeholder: ({ node }) => {
      if (node.type.name === "heading") return "Heading…";
      return "Start writing — type / for commands…";
    },
  }),
  Typography,
  Youtube.configure({
    width: 720,
    height: 405,
    HTMLAttributes: { class: "blog-youtube" },
  }),
  CharacterCount,
  // Comparison tables ("steel vs fiberglass hood") are the format AI Overviews and answer
  // engines quote most, so posts can carry real <table> markup. Existing
  // bodies (p/h2/h3 only) have no table nodes, so nothing older changes.
  TableKit.configure({ table: { resizable: false, HTMLAttributes: { class: "blog-table" } } }),
];

/**
 * The render-side extension list. Same as editor extensions but without
 * the Placeholder (server doesn't need it) — keeps the SSR HTML clean.
 */
export const renderExtensions = editorExtensions.filter(
  (e) => e.name !== "placeholder",
);
