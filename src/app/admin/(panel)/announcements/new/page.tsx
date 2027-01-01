import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePath } from "@/lib/admin-guard";
import { AnnouncementForm } from "@/components/admin/announcement-form";
import { createAnnouncementAction } from "../actions";
import { loadAnnouncementFormData } from "../form-data";

export const dynamic = "force-dynamic";

export default async function NewAnnouncementPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requirePath("/admin/announcements");
  const [{ error }, data] = await Promise.all([searchParams, loadAnnouncementFormData()]);

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <Link
          href="/admin/announcements"
          className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> Announcements
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">New announcement</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Shows as a storefront banner when published, and can go out as a push notification.
        </p>
      </div>
      {error ? <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive lg:max-w-3xl">{error}</p> : null}
      <AnnouncementForm action={createAnnouncementAction} {...data} />
    </div>
  );
}
