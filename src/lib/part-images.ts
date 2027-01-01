import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import sharp from "sharp";
import { db } from "@/lib/db";
import { PARTS_TAG } from "@/lib/catalog";
import { uploadObject } from "@/lib/r2";

export const MAX_PART_IMAGE_BYTES = 12 * 1024 * 1024;

/**
 * Add one photo to a part: normalise to a 1600px WebP (the storefront serves
 * images unoptimized, so the stored file must already be web-ready), upload to
 * R2 and append it after the existing photos. Shared by the editor's
 * multi-photo uploader (/api/admin/parts/[id]/images) and the form action.
 */
export async function addPartImage(
  partId: string,
  file: File,
  alt: string | null,
): Promise<{ ok: true; id: string; url: string } | { ok: false; error: string }> {
  const part = await db.part.findUnique({ where: { id: partId }, select: { slug: true } });
  if (!part) return { ok: false, error: "Part not found" };
  if (file.size === 0) return { ok: false, error: "Choose an image file" };
  if (file.size > MAX_PART_IMAGE_BYTES) return { ok: false, error: "Image is larger than 12MB" };

  let webp: Buffer;
  try {
    webp = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    return { ok: false, error: "That file is not a valid image" };
  }

  const last = await db.partImage.findFirst({
    where: { partId },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  const position = (last?.position ?? -1) + 1;
  const key = `parts/${part.slug}/${Date.now()}-${position}.webp`;
  const { publicUrl: url } = await uploadObject({ key, body: webp, contentType: "image/webp" });
  const img = await db.partImage.create({ data: { partId, url, alt, position }, select: { id: true } });

  revalidatePath(`/admin/parts/${partId}/edit`);
  revalidatePath(`/parts/${part.slug}`);
  revalidateTag(PARTS_TAG);
  return { ok: true, id: img.id, url };
}
