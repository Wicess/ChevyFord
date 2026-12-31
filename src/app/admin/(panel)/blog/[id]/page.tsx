import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updatePostAction, deletePostAction } from "../actions";

export const dynamic = "force-dynamic";

function Area({
  id,
  name,
  label,
  defaultValue,
  rows = 3,
  mono,
}: {
  id: string;
  name: string;
  label: string;
  defaultValue?: string | null;
  rows?: number;
  mono?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        defaultValue={defaultValue ?? ""}
        className={`w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${mono ? "font-mono text-xs" : ""}`}
      />
    </div>
  );
}

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePath("/admin/blog");
  const { id } = await params;
  const post = await db.blogPost.findUnique({ where: { id } });
  if (!post) notFound();

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Edit post"
        subtitle={`/blog/${post.slug}`}
        action={
          <Link href="/admin/blog" className="text-sm text-primary hover:underline">
            ← All posts
          </Link>
        }
      />

      <form action={updatePostAction} className="space-y-4">
        <input type="hidden" name="id" value={post.id} />

        <div className="space-y-1.5">
          <Label htmlFor="title">Title</Label>
          <Input id="title" name="title" defaultValue={post.title} required />
        </div>

        <Area id="excerpt" name="excerpt" label="Excerpt" defaultValue={post.excerpt} rows={2} />
        <Area
          id="contentHtml"
          name="contentHtml"
          label="Body (HTML)"
          defaultValue={post.contentHtml}
          rows={14}
          mono
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="heroImageUrl">Hero image URL</Label>
            <Input id="heroImageUrl" name="heroImageUrl" defaultValue={post.heroImageUrl ?? ""} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="heroImageAlt">Hero alt text</Label>
            <Input id="heroImageAlt" name="heroImageAlt" defaultValue={post.heroImageAlt ?? ""} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="metaTitle">Meta title</Label>
            <Input id="metaTitle" name="metaTitle" defaultValue={post.metaTitle ?? ""} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tags">Tags (comma-separated)</Label>
            <Input id="tags" name="tags" defaultValue={post.tags.join(", ")} />
          </div>
        </div>

        <Area
          id="metaDescription"
          name="metaDescription"
          label="Meta description"
          defaultValue={post.metaDescription}
          rows={2}
        />

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="published"
            defaultChecked={post.published}
            className="h-4 w-4 accent-[hsl(var(--accent))]"
          />
          Published (live on the storefront)
        </label>

        <div className="flex items-center justify-between">
          <Button type="submit">Save post</Button>
          {post.published ? (
            <Link href={`/blog/${post.slug}`} className="text-sm text-primary hover:underline" target="_blank">
              View live →
            </Link>
          ) : null}
        </div>
      </form>

      <form action={deletePostAction} className="mt-4 border-t pt-4">
        <input type="hidden" name="id" value={post.id} />
        <Button type="submit" variant="ghost" size="sm" className="text-destructive">
          Delete post
        </Button>
      </form>
    </div>
  );
}
