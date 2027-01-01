"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { toast } from "sonner";
import { Download, Loader2, Trash2, Upload, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { removePartImageAction } from "@/app/admin/(panel)/parts/actions";

type Img = { id: string; url: string; alt: string | null };

/**
 * Photos + video for the part editor (ported from WHAM's product editor):
 * multi-photo upload, cover badge, full-quality download (one or all), and an
 * optional video. Everything saves immediately — no "Save part" needed.
 */
export function PartMediaPanel({
  partId,
  slug,
  images,
  videoUrl,
}: {
  partId: string;
  slug: string;
  images: Img[];
  videoUrl: string | null;
}) {
  const router = useRouter();
  const [progress, setProgress] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [uploadingVid, setUploadingVid] = useState(false);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const vidInputRef = useRef<HTMLInputElement>(null);

  async function onPickImages(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (imgInputRef.current) imgInputRef.current.value = "";
    if (files.length === 0) return;
    let done = 0;
    const failed: string[] = [];
    // One request per photo, in order, so the gallery order matches the pick
    // order and each request stays under the platform body cap.
    for (const [i, f] of files.entries()) {
      setProgress(files.length > 1 ? `Uploading ${i + 1}/${files.length}…` : "Uploading…");
      try {
        const fd = new FormData();
        fd.append("file", await shrinkForUpload(f));
        const res = await fetch(`/api/admin/parts/${partId}/images`, { method: "POST", body: fd });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) throw new Error(data?.error || `HTTP ${res.status}`);
        done++;
      } catch (err) {
        failed.push(`${f.name}: ${err instanceof Error ? err.message : "failed"}`);
      }
    }
    setProgress(null);
    if (done) toast.success(`Uploaded ${done} photo${done > 1 ? "s" : ""}`);
    if (failed.length) toast.error(failed.join("\n"));
    router.refresh();
  }

  async function removeImage(id: string) {
    setRemoving(id);
    try {
      const fd = new FormData();
      fd.append("id", id);
      fd.append("partId", partId);
      await removePartImageAction(fd);
      router.refresh();
    } catch {
      toast.error("Couldn't remove that photo");
    } finally {
      setRemoving(null);
    }
  }

  async function onPickVideo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (vidInputRef.current) vidInputRef.current.value = "";
    if (!file) return;
    setUploadingVid(true);
    try {
      const url = await uploadVideo(file);
      await saveVideo(url);
      toast.success("Video uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Video upload failed");
    } finally {
      setUploadingVid(false);
    }
  }

  async function saveVideo(url: string | null) {
    const res = await fetch(`/api/admin/parts/${partId}/video`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoUrl: url }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) throw new Error(data?.error || "Couldn't save the video");
    router.refresh();
  }

  return (
    <aside id="part-media" className="space-y-5 rounded-2xl border bg-card p-4 sm:p-5">
      {/* Photos */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label>Photos</Label>
          <div className="flex items-center gap-1.5">
            {images.length > 1 ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() =>
                  // Spaced out: browsers drop rapid back-to-back downloads.
                  images.forEach((img, i) =>
                    setTimeout(() => downloadMedia(img.url, `${slug}-photo-${i + 1}`), i * 700),
                  )
                }
              >
                <Download className="size-3" />
                All
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => imgInputRef.current?.click()}
              disabled={!!progress}
            >
              {progress ? <Loader2 className="size-3 animate-spin" /> : <Upload className="size-3" />}
              {progress ?? "Upload"}
            </Button>
            <input ref={imgInputRef} type="file" accept="image/*" multiple hidden onChange={onPickImages} />
          </div>
        </div>
        {images.length === 0 ? (
          <p className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
            No photos yet. Upload one or more — the first becomes the cover on the storefront.
          </p>
        ) : (
          <ul className="grid grid-cols-3 gap-2">
            {images.map((img, i) => (
              <li key={img.id} className="group relative aspect-square overflow-hidden rounded-md border bg-muted">
                <Image
                  src={img.url}
                  alt={img.alt ?? `Photo ${i + 1}`}
                  fill
                  sizes="120px"
                  unoptimized
                  className="object-cover"
                />
                {i === 0 && (
                  <span className="absolute left-1 top-1 rounded-sm bg-brand-carbon/85 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                    Cover
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => downloadMedia(img.url, `${slug}-photo-${i + 1}`)}
                  aria-label={`Download photo ${i + 1}`}
                  title="Download full quality"
                  className="absolute bottom-1 right-1 grid size-7 place-items-center rounded-md bg-white/90 text-zinc-900 shadow-sm transition-opacity hover:bg-white sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <Download className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void removeImage(img.id)}
                  disabled={removing === img.id}
                  aria-label={`Remove photo ${i + 1}`}
                  className="absolute right-1 top-1 grid size-7 place-items-center rounded-md bg-destructive/90 text-white transition-opacity hover:bg-destructive sm:size-6 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  {removing === img.id ? <Loader2 className="size-3 animate-spin" /> : <Trash2 className="size-3" />}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-[11px] text-muted-foreground">Photos are converted to WebP automatically.</p>
      </div>

      {/* Video */}
      <div className="space-y-2 border-t pt-4">
        <div className="flex items-center justify-between">
          <Label>Video</Label>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => vidInputRef.current?.click()}
            disabled={uploadingVid}
          >
            {uploadingVid ? <Loader2 className="size-3 animate-spin" /> : <Video className="size-3" />}
            {uploadingVid ? "Uploading…" : videoUrl ? "Replace" : "Upload"}
          </Button>
          <input ref={vidInputRef} type="file" accept="video/*" hidden onChange={onPickVideo} />
        </div>
        {videoUrl ? (
          <div className="overflow-hidden rounded-md border bg-black">
            <video src={videoUrl} controls playsInline preload="metadata" className="aspect-video w-full" />
            <div className="grid grid-cols-2 gap-1 p-1">
              <button
                type="button"
                onClick={() => downloadMedia(videoUrl, `${slug}-video`)}
                className="inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold text-white hover:bg-white/10"
              >
                <Download className="size-3" />
                Download video
              </button>
              <button
                type="button"
                onClick={() =>
                  void saveVideo(null).catch((err) => toast.error(err instanceof Error ? err.message : "Failed"))
                }
                className="inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/10"
              >
                <Trash2 className="size-3" />
                Remove video
              </button>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Optional — plays inline on the part page as the last gallery item.
          </p>
        )}
      </div>
    </aside>
  );
}

/**
 * Save a photo/video at full quality. It goes through our own origin because
 * browsers ignore `download` on another domain and would just open the file.
 */
function downloadMedia(url: string, name: string) {
  const ext = url.split("?")[0].match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase() ?? "";
  const a = document.createElement("a");
  a.href = `/api/admin/media/download?u=${encodeURIComponent(url)}&name=${encodeURIComponent(ext ? `${name}.${ext}` : name)}`;
  a.click();
}

/**
 * Phone photos are often 5–10MB — over the ~4.5MB request cap on Vercel.
 * Re-encode anything large to a 2400px JPEG in the browser first; the server
 * still normalises to a 1600px WebP, so no visible quality is lost.
 */
async function shrinkForUpload(file: File): Promise<File> {
  if (file.size <= 3.5 * 1024 * 1024 || !file.type.startsWith("image/")) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file; // unsupported format in this browser (e.g. HEIC) — let the server try
  }
}

/** Direct presigned PUT to R2, falling back to the server proxy (small files only). */
async function uploadVideo(file: File): Promise<string> {
  try {
    const presignRes = await fetch("/api/admin/media/presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename: file.name, contentType: file.type, sizeBytes: file.size, folder: "parts" }),
    });
    const presign = presignRes.ok ? await presignRes.json().catch(() => null) : null;
    if (presign?.ok) {
      // Generous time box: a video is large, but a silently dropped connection
      // must still fail over instead of hanging forever.
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 10 * 60 * 1000);
      try {
        const put = await fetch(presign.data.url, {
          method: "PUT",
          body: file,
          headers: { "Content-Type": file.type },
          signal: ctrl.signal,
        });
        if (put.ok) return presign.data.publicUrl as string;
      } finally {
        clearTimeout(timer);
      }
    }
  } catch {
    // fall through to the proxy path
  }
  if (file.size > 4 * 1024 * 1024) {
    throw new Error(
      "This video is over 4MB and the storage bucket is blocking direct uploads (R2 CORS rule not set). Upload a clip under 4MB, or add the CORS rule in Cloudflare R2.",
    );
  }
  const fd = new FormData();
  fd.append("file", file);
  fd.append("folder", "parts");
  const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) throw new Error(data?.error || `Upload failed (HTTP ${res.status})`);
  return data.data.publicUrl as string;
}
