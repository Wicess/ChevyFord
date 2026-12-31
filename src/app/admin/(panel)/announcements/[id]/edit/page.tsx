import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { updateAnnouncementAction } from "../../actions";

export const dynamic = "force-dynamic";

/** datetime-local wants "YYYY-MM-DDTHH:mm" in local time. */
function toLocalInput(d: Date | null): string {
  if (!d) return "";
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

export default async function EditAnnouncementPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  await requirePath("/admin/announcements");
  const { id } = await params;
  const { saved } = await searchParams;
  const a = await db.announcement.findUnique({ where: { id } });
  if (!a) notFound();

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Edit announcement"
        subtitle={a.published ? "Published — live on the storefront." : "Draft — not shown yet."}
        action={
          <Link href="/admin/announcements" className="text-sm text-primary hover:underline">
            ← Announcements
          </Link>
        }
      />

      {saved ? <p className="mb-4 rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-600">Saved.</p> : null}

      <form action={updateAnnouncementAction} className="space-y-4 rounded-lg border bg-card p-5">
        <input type="hidden" name="id" value={a.id} />
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Title *</span>
          <input name="title" required defaultValue={a.title} className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Banner message *</span>
          <textarea name="message" required rows={2} defaultValue={a.message} className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Longer body (optional)</span>
          <textarea name="content" rows={4} defaultValue={a.content ?? ""} className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">CTA link (optional)</span>
            <input name="link" defaultValue={a.link ?? ""} className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Schedule (optional)</span>
            <input type="datetime-local" name="scheduledAt" defaultValue={toLocalInput(a.scheduledAt)} className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
          </label>
        </div>
        {a.heroImageUrl ? (
          <div className="flex items-center gap-3">
            <Image src={a.heroImageUrl} alt={a.title} width={96} height={96} unoptimized className="h-16 w-16 rounded-md border object-cover" />
            <span className="text-xs text-muted-foreground">Current hero image. Upload a new one to replace it.</span>
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Hero image URL</span>
            <input name="imageUrl" placeholder="https://…" className="h-10 rounded-md border border-input bg-background px-3 text-sm" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">…or upload a new image</span>
            <input type="file" name="imageFile" accept="image/*" className="text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-sm" />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="published" defaultChecked={a.published} className="h-4 w-4" />
          <span>Published (banner visible on the storefront)</span>
        </label>
        <Button type="submit">Save changes</Button>
      </form>
    </div>
  );
}
