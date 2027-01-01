import { NextResponse } from "next/server";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { blogPostInput } from "@/lib/blog-editor/post-payload";
import { blogTombstone, postColumns, revalidateBlog, slugTaken } from "@/lib/blog-editor/save";
import { slugify, ensureUniqueSlug } from "@/lib/blog-editor/slug";

/** Create a post. TipTap JSON is rendered to HTML and both are stored. */
export async function POST(req: Request) {
  await requirePath("/admin/blog");
  const parsed = blogPostInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid post" }, { status: 422 });
  }
  const data = parsed.data;
  const base = slugify(data.slug?.trim() || data.title) || "post";
  const slug = await ensureUniqueSlug(base, (s) => slugTaken(s));
  const cols = postColumns(data);

  const post = await db.blogPost.create({
    data: { ...cols, slug, publishedAt: cols.published ? new Date() : null },
    select: { id: true, slug: true },
  });
  // Re-using a slug that was deleted earlier: it's live again, drop the 410.
  await db.deletedSlug.deleteMany({ where: { slug: blogTombstone(slug) } });
  revalidateBlog(slug);
  return NextResponse.json({ ok: true, data: post });
}
