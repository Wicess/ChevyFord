import { NextResponse } from "next/server";
import { requireAdmin } from "@/auth";
import { addPartImage } from "@/lib/part-images";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST one photo (multipart `file`, optional `alt`). The editor sends a
 * multi-photo pick as one request per file, so each stays under the ~4.5MB
 * Vercel body cap (it also downsizes in the browser first).
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  const { id } = await ctx.params;
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ ok: false, error: "No file provided" }, { status: 422 });
  const alt = String(form?.get("alt") ?? "").trim() || null;
  const res = await addPartImage(id, file, alt);
  return NextResponse.json(res, { status: res.ok ? 200 : 422 });
}
