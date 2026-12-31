import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createPostAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function BlogAdminPage() {
  await requirePath("/admin/blog");
  const posts = await db.blogPost.findMany({
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, slug: true, published: true, updatedAt: true },
  });

  return (
    <div className="max-w-3xl">
      <PageHeader title="Blog & content" subtitle="Guides and articles that feed the internal-link mesh." />

      <form action={createPostAction} className="mb-8 flex flex-wrap items-end gap-2 rounded-lg border bg-card p-4">
        <div className="min-w-[220px] flex-1 space-y-1.5">
          <Label htmlFor="title">New post title</Label>
          <Input id="title" name="title" placeholder="C8 Corvette first upgrades…" required />
        </div>
        <Button type="submit">Create draft</Button>
      </form>

      {posts.length === 0 ? (
        <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">No posts yet.</p>
      ) : (
        <div className="divide-y rounded-lg border bg-card">
          {posts.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <Link href={`/admin/blog/${p.id}`} className="font-medium text-primary hover:underline">
                  {p.title}
                </Link>
                <p className="truncate text-xs text-muted-foreground">/blog/{p.slug}</p>
              </div>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide",
                  p.published
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {p.published ? "live" : "draft"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
