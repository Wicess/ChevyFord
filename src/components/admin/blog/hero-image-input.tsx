"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { uploadBlogImage } from "@/lib/blog-editor/upload-client";

/**
 * Hero image picker for the blog editor. Uploads through R2 the same
 * way inline body images do. Renders an empty drop zone when nothing
 * is set, or a 16:9 preview with a remove button once a URL exists.
 */
export function HeroImageInput({
  value,
  altValue,
  onChange,
  onAltChange,
}: {
  value: string | null;
  altValue: string;
  onChange: (url: string | null) => void;
  onAltChange: (alt: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  async function pick(file: File) {
    setUploading(true);
    try {
      const url = await uploadBlogImage(file);
      onChange(url);
      if (!altValue) onAltChange(file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void pick(f);
          e.target.value = "";
        }}
      />
      {value ? (
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
          <div className="relative aspect-[16/9] w-full">
            <Image src={value} alt={altValue || "Hero"} fill sizes="600px" className="object-cover" />
            <button
              type="button"
              onClick={() => onChange(null)}
              aria-label="Remove hero image"
              className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
            >
              <X className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-carbon shadow-sm hover:bg-white"
            >
              {uploading ? <Loader2 className="size-3 animate-spin" /> : <ImagePlus className="size-3" />}
              Replace
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="grid w-full place-items-center rounded-2xl border-2 border-dashed border-zinc-300 bg-zinc-50/60 p-8 transition-colors hover:border-brand-torch hover:bg-brand-torch/5"
        >
          {uploading ? (
            <span className="flex items-center gap-2 text-sm font-semibold text-zinc-600">
              <Loader2 className="size-4 animate-spin" /> Uploading…
            </span>
          ) : (
            <span className="flex flex-col items-center gap-1.5 text-sm font-semibold text-zinc-600">
              <ImagePlus className="size-6 text-zinc-400" />
              Click to upload a hero image
              <span className="text-[11px] font-normal text-zinc-400">JPG / PNG / WebP — up to 8MB</span>
            </span>
          )}
        </button>
      )}
      <input
        type="text"
        value={altValue}
        onChange={(e) => onAltChange(e.target.value)}
        placeholder="Image alt text (for SEO & accessibility)"
        className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-brand-carbon placeholder:text-zinc-400 focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
      />
    </div>
  );
}
