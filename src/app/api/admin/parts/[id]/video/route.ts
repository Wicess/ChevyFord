import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/auth";
import { db } from "@/lib/db";
import { PARTS_TAG } from "@/lib/catalog";
import { publicUrl } from "@/lib/r2";

export const runtime = "nodejs";

// Only a file in our own bucket can be attached — never an arbitrary URL.
const schema = z.object({ videoUrl: z.string().url().nullable() });

/** Set or clear a part's video (the file itself is uploaded to R2 first). */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  const { id } = await ctx.params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid video" }, { status: 422 });
  const { videoUrl } = parsed.data;
  if (videoUrl && !videoUrl.startsWith(publicUrl(""))) {
    return NextResponse.json({ ok: false, error: "Video must be uploaded here first" }, { status: 422 });
  }
  const part = await db.part.update({ where: { id }, data: { videoUrl }, select: { slug: true } }).catch(() => null);
  if (!part) return NextResponse.json({ ok: false, error: "Part not found" }, { status: 404 });
  revalidatePath(`/admin/parts/${id}/edit`);
  revalidatePath(`/parts/${part.slug}`);
  revalidateTag(PARTS_TAG);
  return NextResponse.json({ ok: true });
}
