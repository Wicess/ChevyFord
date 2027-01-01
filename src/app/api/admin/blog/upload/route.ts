import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { requirePath } from "@/lib/admin-guard";
import { uploadObject } from "@/lib/r2";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Blog / author image upload. Converts to WebP (max 2000px on the long side)
 * and stores it at `<folder>/<yyyymm>/<sha1-12>.webp`. The key is a hash of
 * the output bytes, so the same image uploaded twice reuses one object and a
 * new image is always a new URL (no stale CDN caches).
 */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Expected a file upload." }, { status: 400 });
  }
  const file = form.get("file");
  const rawFolder = form.get("folder");
  const folder = rawFolder === "authors" ? "authors" : rawFolder === "announcements" ? "announcements" : "blog";
  // Announcement heroes are uploaded by whoever runs Announcements, which a
  // staff login can have without the blog area.
  await requirePath(folder === "announcements" ? "/admin/announcements" : "/admin/blog");
  if (!(file instanceof Blob)) return NextResponse.json({ ok: false, error: "No file in the request." }, { status: 400 });
  if (!(file.type || "").startsWith("image/")) {
    return NextResponse.json({ ok: false, error: `Not an image (type: ${file.type || "unknown"}).` }, { status: 422 });
  }
  if (file.size > 4.4 * 1024 * 1024) {
    return NextResponse.json({ ok: false, error: "Image is too large — keep it under 4 MB." }, { status: 413 });
  }

  let webp: Buffer;
  try {
    webp = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate() // honour phone EXIF orientation
      .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    return NextResponse.json({ ok: false, error: "Couldn't read that image. Try a JPG, PNG or WebP." }, { status: 422 });
  }

  const hash = createHash("sha1").update(webp).digest("hex").slice(0, 12);
  const yyyymm = new Date().toISOString().slice(0, 7).replace("-", "");
  const key = `${folder}/${yyyymm}/${hash}.webp`;
  try {
    const { publicUrl } = await uploadObject({ key, body: webp, contentType: "image/webp" });
    return NextResponse.json({ ok: true, url: publicUrl });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? `Storage upload failed: ${err.message}` : "Storage upload failed" },
      { status: 500 },
    );
  }
}
