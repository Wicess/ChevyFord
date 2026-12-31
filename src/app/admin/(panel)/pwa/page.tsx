import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { pushConfigured } from "@/lib/webpush";
import { Send, Smartphone, BellRing, Download } from "lucide-react";
import { broadcastPushAction } from "./actions";

export const dynamic = "force-dynamic";

const inputCls = "h-10 rounded-md border border-input bg-background px-3 text-sm";

function Stat({ label, value, icon: Icon }: { label: string; value: string | number; icon: typeof Send }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-4 w-4" />
        <p className="text-xs uppercase tracking-wider">{label}</p>
      </div>
      <p className="mt-1 font-display text-2xl tabular-nums">{value}</p>
    </div>
  );
}

export default async function PwaPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; failed?: string; pruned?: string; error?: string }>;
}) {
  await requirePath("/admin/pwa");
  const sp = await searchParams;

  const [activeSubs, installs, enabled, recentEvents] = await Promise.all([
    db.pushSubscription.count({ where: { active: true } }),
    db.pwaInstall.count({ where: { uninstalledAt: null } }),
    db.pwaInstall.count({ where: { notificationsEnabled: true, uninstalledAt: null } }),
    db.pwaEvent.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const configured = pushConfigured();

  return (
    <div>
      <PageHeader title="PWA & Push" subtitle="Install stats, push subscribers, and a broadcast composer." />

      {!configured ? (
        <p className="mb-4 rounded-md bg-amber-500/10 px-3 py-2 text-sm text-amber-600">
          Push is off until VAPID keys are set. Generate a pair with <code>npx web-push generate-vapid-keys</code> and set
          VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT and NEXT_PUBLIC_VAPID_PUBLIC_KEY.
        </p>
      ) : null}
      {sp.sent != null ? (
        <p className="mb-4 rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-600">
          Broadcast sent: {sp.sent} delivered{sp.failed && sp.failed !== "0" ? `, ${sp.failed} failed` : ""}
          {sp.pruned && sp.pruned !== "0" ? `, ${sp.pruned} stale removed` : ""}.
        </p>
      ) : null}
      {sp.error ? <p className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{sp.error}</p> : null}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Push subscribers" value={activeSubs} icon={BellRing} />
        <Stat label="Installed devices" value={installs} icon={Smartphone} />
        <Stat label="Notifications on" value={enabled} icon={Download} />
      </div>

      <div className="mb-6 rounded-lg border bg-card p-5">
        <h2 className="mb-3 font-display text-base uppercase tracking-wide">Broadcast a push</h2>
        <form action={broadcastPushAction} className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Title *</span>
            <input name="title" required className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Link (optional)</span>
            <input name="url" placeholder="/parts" className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-muted-foreground">Body *</span>
            <textarea name="body" required rows={2} className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" size="sm" className="gap-1.5" disabled={!configured || activeSubs === 0}>
              <Send className="h-3.5 w-3.5" /> Send to {activeSubs} subscriber{activeSubs === 1 ? "" : "s"}
            </Button>
          </div>
        </form>
        <p className="mt-2 text-xs text-muted-foreground">Tip: for store announcements, use the Announcements page — it tracks delivery + click-through per message.</p>
      </div>

      <div className="rounded-lg border bg-card">
        <div className="border-b px-4 py-3 text-sm font-medium">Recent PWA events</div>
        {recentEvents.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No install/prompt events yet.</p>
        ) : (
          <ul className="divide-y text-sm">
            {recentEvents.map((e) => (
              <li key={e.id} className="flex items-center justify-between px-4 py-2.5">
                <span className="font-medium">{e.type.replace(/_/g, " ")}</span>
                <span className="text-xs text-muted-foreground">
                  {e.os ? `${e.os} · ` : ""}{e.createdAt.toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
