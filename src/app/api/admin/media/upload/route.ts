import { NextResponse } from "next/server";
import { requireAdmin } from "@/auth";
import { buildMediaKey, uploadObject } from "@/lib/r2";

// Proxy upload: browser → our server → R2. Works even when the client's network
// can't reach the R2 endpoint directly. Vercel caps the request body (~4.5MB),
// so this is for screenshots / QR codes, not large media.
export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 25 * 1024 * 1024;
const ALLOWED_FOLDERS = ["parts", "uploads", "blog", "banners"] as const;

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ ok: false, error: "Expected multipart form data" }, { status: 400 });
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ ok: false, error: "No file provided" }, { status: 422 });
  if (!/^(image|video)\//.test(file.type)) {
    return NextResponse.json({ ok: false, error: "Only image or video files are allowed" }, { status: 422 });
  }
  if (file.size < 1 || file.size > MAX_BYTES) {
    return NextResponse.json({ ok: false, error: "File too large" }, { status: 413 });
  }

  const folderRaw = String(form.get("folder") ?? "uploads");
  const folder = (ALLOWED_FOLDERS as readonly string[]).includes(folderRaw)
    ? (folderRaw as (typeof ALLOWED_FOLDERS)[number])
    : "uploads";
  const key = buildMediaKey({ folder, filename: file.name });
  try {
    const { publicUrl } = await uploadObject({
      key,
      body: Buffer.from(await file.arrayBuffer()),
      contentType: file.type,
    });
    return NextResponse.json({ ok: true, data: { publicUrl, key } });
  } catch (err) {
    console.error("[media/upload] R2 upload failed:", err);
    return NextResponse.json({ ok: false, error: "Upload to storage failed" }, { status: 502 });
  }
}
