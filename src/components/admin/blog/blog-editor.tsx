"use client";

import { useCallback, useEffect, useRef } from "react";
import { useEditor, EditorContent, type JSONContent, type Editor } from "@tiptap/react";
import {
  Bold,
  Italic,
  Strikethrough,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code,
  Link2,
  ImagePlus,
  Minus,
  Undo2,
  Redo2,
  Youtube,
} from "lucide-react";
import { toast } from "sonner";
import { editorExtensions } from "@/lib/blog-editor/extensions";
import { uploadBlogImage } from "@/lib/blog-editor/upload-client";

/**
 * Rich-text editor used in the blog authoring pages. Wraps TipTap with a
 * compact sticky toolbar, image-upload that pipes through R2, and an
 * onChange callback that emits both the JSON document and a serialized
 * word count.
 */
export function BlogEditor({
  initialContent,
  initialHtml,
  onChange,
}: {
  initialContent: JSONContent | null;
  /** Older posts were written as HTML only; the editor parses it on load. */
  initialHtml?: string | null;
  onChange: (json: JSONContent, wordCount: number) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const editor = useEditor({
    extensions: editorExtensions,
    content: initialContent ?? (initialHtml || defaultDoc()),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "prose prose-zinc max-w-none min-h-[420px] break-words focus:outline-none [&_.blog-quote]:border-l-4 [&_.blog-quote]:border-brand-gold [&_.blog-quote]:bg-zinc-50 [&_.blog-quote]:px-5 [&_.blog-quote]:py-3 [&_.blog-quote]:italic [&_.blog-image]:rounded-xl [&_.blog-image]:my-6 [&_.blog-rule]:my-8 [&_.blog-rule]:border-zinc-200 [&_.blog-link]:text-brand-torch [&_.blog-link]:underline [&_.blog-link]:underline-offset-2 [&_.blog-youtube]:rounded-xl [&_.blog-youtube]:overflow-hidden",
      },
    },
    // Report the loaded document straight away, so saving a post whose body
    // was never touched (e.g. an HTML-only post opened for a meta edit) keeps
    // its body instead of sending an empty doc.
    onCreate({ editor }) {
      onChange(editor.getJSON(), editor.storage.characterCount?.words?.() ?? 0);
    },
    onUpdate({ editor }) {
      const json = editor.getJSON();
      // CharacterCount extension provides word count for free.
      const wc = editor.storage.characterCount?.words?.() ?? 0;
      onChange(json, wc);
    },
  });

  // Keep editor content in sync if the parent swaps the initialContent
  // (only really happens when the page first hydrates with a fetched post).
  useEffect(() => {
    if (!editor || !initialContent) return;
    const current = editor.getJSON();
    if (JSON.stringify(current) === JSON.stringify(initialContent)) return;
    editor.commands.setContent(initialContent, { emitUpdate: false });
  }, [editor, initialContent]);

  const insertImage = useCallback(
    async (file: File) => {
      if (!editor) return;
      const t = toast.loading(`Uploading ${file.name}…`);
      try {
        const url = await uploadBlogImage(file);
        editor.chain().focus().setImage({ src: url, alt: file.name }).run();
        toast.success("Image inserted", { id: t });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Upload failed", { id: t });
      }
    },
    [editor],
  );

  if (!editor) {
    return (
      <div className="min-h-[420px] animate-pulse rounded-xl border border-zinc-200 bg-zinc-50" />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <Toolbar editor={editor} onPickImage={() => fileInputRef.current?.click()} />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void insertImage(file);
          e.target.value = "";
        }}
      />
      <div className="px-5 py-6 sm:px-8 sm:py-8">
        <EditorContent editor={editor} />
      </div>
      <Footer editor={editor} />
    </div>
  );
}

function defaultDoc(): JSONContent {
  return { type: "doc", content: [{ type: "paragraph" }] };
}

function Toolbar({ editor, onPickImage }: { editor: Editor; onPickImage: () => void }) {
  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-zinc-200 bg-white/95 px-3 py-2 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <ToolBtn label="Bold" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
        <Bold className="size-4" />
      </ToolBtn>
      <ToolBtn label="Italic" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <Italic className="size-4" />
      </ToolBtn>
      <ToolBtn label="Strikethrough" active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()}>
        <Strikethrough className="size-4" />
      </ToolBtn>
      <Divider />
      <ToolBtn label="Heading 2" active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
        <Heading2 className="size-4" />
      </ToolBtn>
      <ToolBtn label="Heading 3" active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
        <Heading3 className="size-4" />
      </ToolBtn>
      <Divider />
      <ToolBtn label="Bullet list" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>
        <List className="size-4" />
      </ToolBtn>
      <ToolBtn label="Ordered list" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        <ListOrdered className="size-4" />
      </ToolBtn>
      <ToolBtn label="Quote" active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
        <Quote className="size-4" />
      </ToolBtn>
      <ToolBtn label="Code block" active={editor.isActive("codeBlock")} onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
        <Code className="size-4" />
      </ToolBtn>
      <Divider />
      <ToolBtn
        label="Link"
        active={editor.isActive("link")}
        onClick={() => {
          const previous = editor.getAttributes("link").href as string | undefined;
          const next = window.prompt("Link URL (leave blank to remove):", previous ?? "https://");
          if (next === null) return;
          if (next.trim() === "") editor.chain().focus().extendMarkRange("link").unsetLink().run();
          else editor.chain().focus().extendMarkRange("link").setLink({ href: next.trim() }).run();
        }}
      >
        <Link2 className="size-4" />
      </ToolBtn>
      <ToolBtn label="Image" onClick={onPickImage}>
        <ImagePlus className="size-4" />
      </ToolBtn>
      <ToolBtn
        label="YouTube"
        onClick={() => {
          const url = window.prompt("YouTube URL:");
          if (!url) return;
          editor.chain().focus().setYoutubeVideo({ src: url }).run();
        }}
      >
        <Youtube className="size-4" />
      </ToolBtn>
      <ToolBtn label="Divider" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
        <Minus className="size-4" />
      </ToolBtn>
      <Divider />
      <ToolBtn label="Undo" onClick={() => editor.chain().focus().undo().run()}>
        <Undo2 className="size-4" />
      </ToolBtn>
      <ToolBtn label="Redo" onClick={() => editor.chain().focus().redo().run()}>
        <Redo2 className="size-4" />
      </ToolBtn>
    </div>
  );
}

function Footer({ editor }: { editor: Editor }) {
  const words = editor.storage.characterCount?.words?.() ?? 0;
  const chars = editor.storage.characterCount?.characters?.() ?? 0;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return (
    <div className="flex items-center justify-between border-t border-zinc-200 bg-zinc-50/60 px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
      <span>
        {words.toLocaleString()} words · {chars.toLocaleString()} chars
      </span>
      <span>~{minutes} min read</span>
    </div>
  );
}

function ToolBtn({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={
        active
          ? "grid size-8 place-items-center rounded-md bg-brand-carbon text-white"
          : "grid size-8 place-items-center rounded-md text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-brand-carbon"
      }
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="mx-1 h-5 w-px bg-zinc-200" />;
}
