import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/auth";
import { buildMediaKey, createUploadUrl } from "@/lib/r2";

// Presigned direct-to-R2 PUT (ported from WHAM). Used for part videos, which
// are too large for the ~4.5MB Vercel body cap on the proxy upload route.
const schema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string().regex(/^(image|video)\//),
  sizeBytes: z.number().int().min(1).max(200 * 1024 * 1024),
  folder: z.enum(["parts", "uploads"]).optional(),
});

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid file" }, { status: 422 });
  const key = buildMediaKey({ folder: parsed.data.folder ?? "uploads", filename: parsed.data.filename });
  const data = await createUploadUrl({ key, contentType: parsed.data.contentType });
  return NextResponse.json({ ok: true, data });
}
