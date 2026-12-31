import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { createAnnouncementAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewAnnouncementPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requirePath("/admin/announcements");
  const { error } = await searchParams;

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="New announcement"
        subtitle="Shows as a storefront banner when published; optionally broadcast to push."
        action={
          <Link href="/admin/announcements" className="text-sm text-primary hover:underline">
            ← Announcements
          </Link>
        }
      />

      {error ? (
        <p className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      ) : null}

      <form action={createAnnouncementAction} className="space-y-4 rounded-lg border bg-card p-5">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Title *</span>
          <input name="title" required className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Banner message *</span>
          <textarea name="message" required rows={2} className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Longer body (optional — shown on the announcement page)</span>
          <textarea name="content" rows={4} className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">CTA link (optional)</span>
            <input name="link" placeholder="/parts or https://…" className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Schedule (optional)</span>
            <input type="datetime-local" name="scheduledAt" className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Hero image URL (optional)</span>
            <input name="imageUrl" placeholder="https://…" className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">…or upload an image</span>
            <input type="file" name="imageFile" accept="image/*" className="text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-sm" />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="published" className="h-4 w-4" />
          <span>Publish now (show the banner immediately)</span>
        </label>
        <div className="flex items-center gap-3">
          <Button type="submit">Create announcement</Button>
          <span className="text-xs text-muted-foreground">You can edit, push or unpublish it afterward.</span>
        </div>
      </form>
    </div>
  );
}
