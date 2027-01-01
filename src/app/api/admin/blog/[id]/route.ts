import { NextResponse } from "next/server";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { blogPostInput } from "@/lib/blog-editor/post-payload";
import { blogTombstone, postColumns, revalidateBlog, slugTaken } from "@/lib/blog-editor/save";
import { slugify, ensureUniqueSlug } from "@/lib/blog-editor/slug";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await requirePath("/admin/blog");
  const { id } = await params;
  const existing = await db.blogPost.findUnique({ where: { id }, select: { slug: true, publishedAt: true } });
  if (!existing) return NextResponse.json({ ok: false, error: "Post not found" }, { status: 404 });

  const parsed = blogPostInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid post" }, { status: 422 });
  }
  const data = parsed.data;

  // Only move the URL when the author actually edited the slug — and never
  // for a post that has been live: its URL has rankings and links, and blog
  // URLs have no redirect layer, so a rename would just 404 the old one.
  let slug = existing.slug;
  const wanted = data.slug ? slugify(data.slug) : "";
  if (wanted && wanted !== existing.slug) {
    if (existing.publishedAt) {
      return NextResponse.json(
        { ok: false, error: "This guide has been live, so its URL is locked to protect its search ranking." },
        { status: 409 },
      );
    }
    slug = await ensureUniqueSlug(wanted, (s) => slugTaken(s, id));
  }

  const cols = postColumns(data);
  // publishedAt is stamped once, on the first publish, and kept after that —
  // re-saving must not make an old guide look brand new to Search Console.
  const publishedAt = cols.published ? (existing.publishedAt ?? new Date()) : existing.publishedAt;

  await db.blogPost.update({ where: { id }, data: { ...cols, slug, publishedAt } });

  if (slug !== existing.slug) {
    // The old URL had traffic/backlinks: tombstone it so it can be 301'd or
    // 410'd, and clear any tombstone on the new one.
    await db.deletedSlug.upsert({
      where: { slug: blogTombstone(existing.slug) },
      update: { kind: "blog-post" },
      create: { slug: blogTombstone(existing.slug), kind: "blog-post" },
    });
    await db.deletedSlug.deleteMany({ where: { slug: blogTombstone(slug) } });
    revalidateBlog(existing.slug);
  }
  revalidateBlog(slug);
  return NextResponse.json({ ok: true, data: { id, slug } });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await requirePath("/admin/blog");
  const { id } = await params;
  const existing = await db.blogPost.findUnique({ where: { id }, select: { slug: true } });
  if (!existing) return NextResponse.json({ ok: false, error: "Post not found" }, { status: 404 });
  await db.blogPost.delete({ where: { id } });
  await db.deletedSlug.upsert({
    where: { slug: blogTombstone(existing.slug) },
    update: { kind: "blog-post" },
    create: { slug: blogTombstone(existing.slug), kind: "blog-post" },
  });
  revalidateBlog(existing.slug);
  return NextResponse.json({ ok: true });
}
