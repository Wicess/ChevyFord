import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { pushConfigured } from "@/lib/webpush";
import { Megaphone, Plus, Send, MousePointerClick, CheckCircle2 } from "lucide-react";
import { AnnouncementDeleteButton, AnnouncementPushButton } from "@/components/admin/announcement-actions";

export const dynamic = "force-dynamic";

export default async function AnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requirePath("/admin/announcements");
  const { error } = await searchParams;

  const [items, activeSubs] = await Promise.all([
    db.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    db.pushSubscription.count({ where: { active: true } }),
  ]);
  const canPush = pushConfigured();

  return (
    <div>
      <PageHeader
        title="Announcements"
        subtitle={
          canPush
            ? `Storefront banner + push to ${activeSubs.toLocaleString()} subscriber${activeSubs === 1 ? "" : "s"}.`
            : "Storefront banner. (Push is off until VAPID keys are set.)"
        }
        action={
          <Button asChild size="sm">
            <Link href="/admin/announcements/new" className="gap-1.5">
              <Plus className="h-4 w-4" /> New
            </Link>
          </Button>
        }
      />

      {error ? (
        <p className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      ) : null}

      {items.length === 0 ? (
        <div className="grid place-items-center rounded-lg border bg-card py-16 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
            <Megaphone className="h-5 w-5" />
          </div>
          <p className="mt-4 font-medium">No announcements yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Create one to show a banner or broadcast a drop.</p>
          <Button asChild className="mt-5" size="sm">
            <Link href="/admin/announcements/new">Create your first</Link>
          </Button>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((a) => {
            const scheduled = a.scheduledAt && a.scheduledAt > new Date();
            return (
              <li key={a.id} className="rounded-lg border bg-card p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/announcements/${a.id}/edit`} className="font-medium text-primary hover:underline">
                        {a.title}
                      </Link>
                      {a.published ? <Badge variant="success">Published</Badge> : <Badge variant="muted">Draft</Badge>}
                      {scheduled ? (
                        <Badge variant="outline">
                          Scheduled · {a.scheduledAt!.toLocaleString()}
                        </Badge>
                      ) : null}
                      {a.pushed ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-primary">
                          <Send className="h-3 w-3" /> Pushed
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{a.message}</p>
                    {a.pushed ? (
                      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3 text-emerald-500" /> {a.sentCount} delivered
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MousePointerClick className="h-3 w-3" /> {a.clickCount} click{a.clickCount === 1 ? "" : "s"}
                        </span>
                        {a.failedCount > 0 ? <span className="text-destructive">{a.failedCount} failed</span> : null}
                      </div>
                    ) : null}
                    <p className="mt-2 text-[11px] text-muted-foreground/70">
                      Created {a.createdAt.toLocaleString()}
                    </p>
                  </div>
                  <div className={cn("flex flex-wrap items-center gap-1.5 sm:flex-col sm:items-stretch")}>
                    {a.published && canPush ? (
                      <AnnouncementPushButton id={a.id} disabled={activeSubs === 0} label={a.pushed ? "Resend push" : "Send push"} />
                    ) : null}
                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/admin/announcements/${a.id}/edit`}>Edit</Link>
                    </Button>
                    <AnnouncementDeleteButton id={a.id} title={a.title} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
