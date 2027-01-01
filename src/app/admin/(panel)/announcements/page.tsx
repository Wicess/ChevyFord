import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { pushConfigured } from "@/lib/webpush";
import { Megaphone, Pencil, Plus, Send, MousePointerClick, CheckCircle2, XCircle, Trash2 } from "lucide-react";
import { LocalTime } from "@/components/admin/local-time";
import { AnnouncementDeleteButton, AnnouncementPushButton } from "@/components/admin/announcement-actions";

export const dynamic = "force-dynamic";

export default async function AnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requirePath("/admin/announcements");
  const { error } = await searchParams;

  const [items, activeSubs, installed] = await Promise.all([
    db.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    db.pushSubscription.count({ where: { active: true } }),
    db.pwaInstall.count({ where: { uninstalledAt: null } }),
  ]);
  const canPush = pushConfigured();

  const plural = (n: number, w: string) => `${n.toLocaleString()} ${w}${n === 1 ? "" : "s"}`;

  // Layout ported from WHAM: thumbnail, status badges, per-send delivery chips.
  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Announcements</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {canPush ? (
              <>
                Storefront banner plus a push notification to <strong>{plural(activeSubs, "subscriber")}</strong> across{" "}
                <strong>{plural(installed, "installed device")}</strong>.
              </>
            ) : (
              "Storefront banner. Push notifications are off until the VAPID keys are set."
            )}
          </p>
        </div>
        <Button asChild className="self-start sm:self-auto">
          <Link href="/admin/announcements/new">
            <Plus className="size-4" /> New announcement
          </Link>
        </Button>
      </div>

      {error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      ) : null}

      {items.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border bg-card py-16 text-center">
          <div className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
            <Megaphone className="size-5" />
          </div>
          <p className="mt-4 font-semibold">No announcements yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Create one to show a banner or broadcast a drop.</p>
          <Button asChild className="mt-5">
            <Link href="/admin/announcements/new">Create your first</Link>
          </Button>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((a) => {
            const thumb = a.heroImageUrl ?? a.imageUrl;
            const scheduled = a.scheduledAt && a.scheduledAt > new Date();
            const ctr = a.sentCount > 0 ? Math.round((a.clickCount / a.sentCount) * 100) : null;
            return (
              <li
                key={a.id}
                className="overflow-hidden rounded-2xl border bg-card transition-colors hover:border-brand-torch/60"
              >
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:p-5">
                  <div className="flex min-w-0 flex-1 gap-4">
                    <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-muted sm:size-24">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumb} alt="" className="size-full object-cover" loading="lazy" />
                      ) : (
                        <span className="grid size-full place-items-center text-muted-foreground/40">
                          <Megaphone className="size-6" />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/announcements/${a.id}/edit`}
                          className="text-base font-bold text-foreground hover:text-brand-torch"
                        >
                          {a.title}
                        </Link>
                        {a.published ? <Badge variant="success">Published</Badge> : <Badge variant="muted">Draft</Badge>}
                        {scheduled ? (
                          <Badge variant="outline">Scheduled · <LocalTime iso={a.scheduledAt!.toISOString()} /></Badge>
                        ) : null}
                        {a.pushed ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-brand-torch/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-torch">
                            <Send className="size-3" /> Pushed
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{a.message}</p>

                      {a.pushed ? (
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                            <CheckCircle2 className="size-3" /> {a.sentCount} delivered
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${
                              a.clickCount > 0 ? "bg-brand-torch/10 text-brand-torch" : "bg-muted text-muted-foreground"
                            }`}
                            title={ctr !== null ? `${ctr}% click-through` : undefined}
                          >
                            <MousePointerClick className="size-3" /> {a.clickCount} click{a.clickCount === 1 ? "" : "s"}
                            {ctr !== null && a.clickCount > 0 ? <span className="text-[10px] opacity-70">· {ctr}%</span> : null}
                          </span>
                          {a.failedCount > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 font-bold text-rose-700 dark:bg-rose-500/10 dark:text-rose-400">
                              <XCircle className="size-3" /> {a.failedCount} failed
                            </span>
                          ) : null}
                          {a.prunedCount > 0 ? (
                            <span
                              className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-bold text-amber-700 dark:bg-amber-500/10 dark:text-amber-400"
                              title="Subscriptions the browser reported as gone — removed so the next send skips them"
                            >
                              <Trash2 className="size-3" /> {a.prunedCount} pruned
                            </span>
                          ) : null}
                          {a.pushSentAt ? (
                            <span className="text-muted-foreground">Sent <LocalTime iso={a.pushSentAt.toISOString()} /></span>
                          ) : null}
                        </div>
                      ) : null}

                      <p className="mt-2 text-[11px] text-muted-foreground/70">
                        Created <LocalTime iso={a.createdAt.toISOString()} style="full" />
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t pt-3 sm:flex-col sm:items-stretch sm:border-0 sm:pt-0">
                    {a.published && canPush ? (
                      <AnnouncementPushButton
                        id={a.id}
                        disabled={activeSubs === 0}
                        label={a.pushed ? "Resend push" : "Send push"}
                      />
                    ) : null}
                    <Link
                      href={`/admin/announcements/${a.id}/edit`}
                      className="inline-flex items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-brand-torch transition-colors hover:bg-brand-torch/10"
                    >
                      <Pencil className="size-3.5" /> Edit
                    </Link>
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
