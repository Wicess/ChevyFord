import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { AnnouncementForm } from "@/components/admin/announcement-form";
import { updateAnnouncementAction } from "../../actions";
import { loadAnnouncementFormData } from "../../form-data";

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
  const [{ saved }, a, data] = await Promise.all([
    searchParams,
    db.announcement.findUnique({ where: { id } }),
    loadAnnouncementFormData(),
  ]);
  if (!a) notFound();

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <Link
          href="/admin/announcements"
          className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> Announcements
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Edit announcement</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {a.published ? "Published — live on the storefront." : "Draft — not shown yet."}
          {a.pushed ? ` Pushed to ${a.sentCount.toLocaleString()} device${a.sentCount === 1 ? "" : "s"}.` : ""}
        </p>
      </div>
      {saved ? (
        <p className="rounded-xl bg-emerald-500/10 px-3 py-2 text-sm font-medium text-emerald-700 dark:text-emerald-400 lg:max-w-3xl">
          Saved.
        </p>
      ) : null}
      <AnnouncementForm
        action={updateAnnouncementAction}
        initial={{
          id: a.id,
          title: a.title,
          message: a.message,
          content: a.content,
          heroImageUrl: a.heroImageUrl ?? a.imageUrl,
          link: a.link,
          published: a.published,
          scheduledAt: toLocalInput(a.scheduledAt),
        }}
        {...data}
      />
    </div>
  );
}
