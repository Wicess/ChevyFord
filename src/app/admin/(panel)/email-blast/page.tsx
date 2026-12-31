import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Send } from "lucide-react";
import { createBlastAction, sendShiftAction, deleteBlastAction } from "./actions";

export const dynamic = "force-dynamic";

const inputCls = "h-10 rounded-md border border-input bg-background px-3 text-sm";

export default async function EmailBlastPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; created?: string; shift?: string }>;
}) {
  await requirePath("/admin/email-blast");
  const { error, created, shift } = await searchParams;

  const [blasts, activeSubs] = await Promise.all([
    db.emailBlast.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { _count: { select: { recipients: true } } },
    }),
    db.newsletterSubscriber.count({ where: { active: true } }),
  ]);
  const configured = Boolean(env.BREVO_API_KEY);

  return (
    <div>
      <PageHeader
        title="Email Blast"
        subtitle={`Shift-send a campaign to ${activeSubs.toLocaleString()} active subscriber${activeSubs === 1 ? "" : "s"} over Brevo.`}
      />

      {!configured ? (
        <p className="mb-4 rounded-md bg-amber-500/10 px-3 py-2 text-sm text-amber-600">
          Brevo isn’t configured — you can compose blasts, but sending will record recipients as “failed” until BREVO_API_KEY + a verified sender are set.
        </p>
      ) : null}
      {created ? <p className="mb-4 rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-600">Blast created. Send the first shift below.</p> : null}
      {shift ? <p className="mb-4 rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-600">{shift}</p> : null}
      {error ? <p className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}

      <details className="mb-6 rounded-lg border bg-card" open={blasts.length === 0}>
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">+ Compose blast</summary>
        <form action={createBlastAction} className="grid gap-3 border-t p-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-muted-foreground">Subject *</span>
            <input name="subject" required className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Preheader (inbox preview)</span>
            <input name="preheader" className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Eyebrow (small kicker)</span>
            <input name="eyebrow" placeholder="NEW DROP" className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-muted-foreground">Heading *</span>
            <input name="heading" required className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-muted-foreground">Body *</span>
            <textarea name="body" required rows={4} className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">CTA label</span>
            <input name="ctaLabel" defaultValue="Shop Now" className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">CTA link (path or URL)</span>
            <input name="ctaUrl" placeholder="/parts/brakes" className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Price text (optional)</span>
            <input name="priceText" placeholder="$199" className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Compare-at (optional)</span>
            <input name="compareAtText" placeholder="$249" className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Urgency line (optional)</span>
            <input name="urgency" placeholder="Ends Sunday" className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Shift size (per send)</span>
            <input name="shiftSize" type="number" defaultValue={100} min={1} max={2000} className={inputCls} />
          </label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="showUnsubscribe" defaultChecked className="h-4 w-4" /> Include unsubscribe link (recommended)
          </label>
          <div className="sm:col-span-2"><Button type="submit" size="sm">Create blast</Button></div>
        </form>
      </details>

      {blasts.length === 0 ? (
        <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">No blasts yet.</p>
      ) : (
        <ul className="space-y-3">
          {blasts.map((b) => {
            const covered = b._count.recipients;
            const pct = activeSubs > 0 ? Math.min(100, Math.round((covered / activeSubs) * 100)) : 0;
            return (
              <li key={b.id} className="rounded-lg border bg-card p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{b.subject}</span>
                      {b.status === "complete" ? <Badge variant="success">Complete</Badge> : <Badge variant="muted">Active</Badge>}
                    </div>
                    <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">{b.heading}</p>
                    <div className="mt-2 h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-muted">
                      <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {covered.toLocaleString()} / {activeSubs.toLocaleString()} reached · shift {b.shiftSize}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 sm:flex-col sm:items-stretch">
                    {b.status !== "complete" ? (
                      <form action={sendShiftAction}>
                        <input type="hidden" name="id" value={b.id} />
                        <Button type="submit" size="sm" className="gap-1.5" disabled={activeSubs === 0}>
                          <Send className="h-3.5 w-3.5" /> Send next shift
                        </Button>
                      </form>
                    ) : null}
                    <form action={deleteBlastAction}>
                      <input type="hidden" name="id" value={b.id} />
                      <Button type="submit" variant="ghost" size="sm" className="text-destructive hover:text-destructive">Delete</Button>
                    </form>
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
