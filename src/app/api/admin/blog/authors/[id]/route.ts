import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { slugify, ensureUniqueSlug } from "@/lib/blog-editor/slug";

const authorInput = z.object({
  name: z.string().min(1).max(120),
  slug: z.string().min(1).max(80).optional(),
  role: z.string().max(80).optional().nullable(),
  bio: z.string().max(2000).optional().nullable(),
  avatarUrl: z.string().url().optional().nullable(),
  email: z.string().email().optional().nullable(),
  twitter: z.string().max(80).optional().nullable(),
  instagram: z.string().max(80).optional().nullable(),
  linkedin: z.string().max(120).optional().nullable(),
  website: z.string().url().optional().nullable(),
});

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requirePath("/admin/blog");
  const { id } = await params;
  const existing = await db.blogAuthor.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = authorInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid", meta: parsed.error.flatten() },
      { status: 422 },
    );
  }
  const data = parsed.data;

  let slug = existing.slug;
  if (data.slug && data.slug !== existing.slug) {
    const base = slugify(data.slug);
    slug = await ensureUniqueSlug(base, async (s) => {
      if (s === existing.slug) return false;
      const hit = await db.blogAuthor.findUnique({ where: { slug: s }, select: { id: true } });
      return !!hit && hit.id !== existing.id;
    });
  }

  const author = await db.blogAuthor.update({
    where: { id },
    data: {
      slug,
      name: data.name.trim(),
      role: data.role?.trim() || null,
      bio: data.bio?.trim() || null,
      avatarUrl: data.avatarUrl || null,
      email: data.email || null,
      twitter: data.twitter?.trim() || null,
      instagram: data.instagram?.trim() || null,
      linkedin: data.linkedin?.trim() || null,
      website: data.website || null,
    },
  });
  // Bylines render on every guide (1h ISR) — refresh them on any change.
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true, data: author });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requirePath("/admin/blog");
  const { id } = await params;
  const existing = await db.blogAuthor.findUnique({
    where: { id },
    include: { _count: { select: { posts: true } } },
  });
  if (!existing) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });

  // SetNull on the post side means we can safely delete an author with
  // posts — bylines just go blank until reassigned. But surface the
  // count so the UI can warn first.
  await db.blogAuthor.delete({ where: { id } });
  // Bylines render on every guide (1h ISR) — refresh them on any change.
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true, data: { reassignedPosts: existing._count.posts } });
}
