import { notFound } from "next/navigation";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { AuthorForm, type AuthorFormInitial } from "@/components/admin/blog/author-form";

export const dynamic = "force-dynamic";

export default async function EditAuthorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePath("/admin/blog");
  const { id } = await params;
  const author = await db.blogAuthor.findUnique({
    where: { id },
    include: { _count: { select: { posts: true } } },
  });
  if (!author) notFound();

  const initial: AuthorFormInitial = {
    id: author.id,
    name: author.name,
    slug: author.slug,
    role: author.role ?? "",
    bio: author.bio ?? "",
    avatarUrl: author.avatarUrl ?? "",
    email: author.email ?? "",
    twitter: author.twitter ?? "",
    instagram: author.instagram ?? "",
    linkedin: author.linkedin ?? "",
    website: author.website ?? "",
    postCount: author._count.posts,
  };

  return <AuthorForm initial={initial} />;
}
