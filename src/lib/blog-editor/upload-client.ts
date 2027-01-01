/**
 * Browser helper: upload an image from the blog editor / author form and get
 * back its public R2 URL. The server converts it to WebP (max 2000px) under a
 * content-hashed key, so a replaced image is always a new URL and no CDN copy
 * goes stale.
 *
 * Phone photos are routinely 5–12 MB, over the ~4.5 MB function body limit,
 * so anything over 3.5 MB is first shrunk in the browser to a 2400px JPEG.
 */
export async function uploadBlogImage(file: File, opts?: { folder?: "blog" | "authors" | "announcements" }): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error(`That file isn't recognised as an image (type: ${file.type || "unknown"}).`);
  }
  const body = new FormData();
  body.append("file", await shrinkForUpload(file));
  body.append("folder", opts?.folder ?? "blog");
  const res = await fetch("/api/admin/blog/upload", { method: "POST", body });
  const data = (await res.json().catch(() => null)) as { ok?: boolean; url?: string; error?: string } | null;
  if (!res.ok || !data?.ok || !data.url) {
    throw new Error(data?.error ?? `Upload failed (HTTP ${res.status}).`);
  }
  return data.url;
}

async function shrinkForUpload(file: File): Promise<File> {
  if (file.size <= 3.5 * 1024 * 1024) return file;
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
    return file; // format this browser can't decode (e.g. HEIC) — let the server try
  }
}
