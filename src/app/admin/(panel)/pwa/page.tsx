import {
  Bell,
  Send,
  XCircle,
  Globe,
  MonitorSmartphone,
  Smartphone,
  Users,
} from "lucide-react";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { pushConfigured } from "@/lib/webpush";
import { broadcastPushAction } from "./actions";
import { countryName } from "@/lib/country-names";
import { markStaleInstallsUninstalled, STALE_NO_PUSH_INSTALL_DAYS } from "@/lib/pwa-installs";
import { PwaInsights } from "@/components/admin/pwa-insights";
import { SubscriberToggleButton, SubscriberDeleteButton } from "@/components/admin/subscriber-actions";
import { VerifyInstallsButton } from "@/components/admin/verify-installs-button";
import { ForgetInstallButton } from "@/components/admin/forget-install-button";

export const dynamic = "force-dynamic";

function timeAgo(date: Date | null): string {
  if (!date) return "—";
  const diff = Date.now() - date.getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d = Math.floor(hr / 24);
  if (d < 30) return `${d}d ago`;
  return date.toLocaleDateString("en-US", { day: "numeric", month: "short" });
}

function endpointHost(endpoint: string): string {
  try {
    return new URL(endpoint).hostname;
  } catch {
    return endpoint.slice(0, 40);
  }
}

function topN(values: (string | null | undefined)[], n = 6): [string, number][] {
  const counts = new Map<string, number>();
  for (const v of values) {
    const k = (v && v.trim()) || "Unknown";
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
}

const inputCls = "h-10 rounded-md border border-input bg-background px-3 text-sm";

export default async function PwaPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; failed?: string; pruned?: string; error?: string }>;
}) {
  await requirePath("/admin/pwa");
  const sp = await searchParams;
  const configured = pushConfigured();
  // Lazy auto-prune: every time admin views this page, mark no-push installs
  // that haven't been opened in STALE_NO_PUSH_INSTALL_DAYS days as
  // uninstalled. This is the only signal available for installs that never
  // enabled notifications — push 410 handles the rest strictly.
  await markStaleInstallsUninstalled();

  const [pwaInstalls, pushSubs] = await Promise.all([
    db.pwaInstall.findMany({ orderBy: { createdAt: "desc" } }),
    db.pushSubscription.findMany({ orderBy: { createdAt: "desc" } }),
  ]);

  // Stitch each install to the PERSON behind it (email, if we ever captured
  // one) via the shared sessionId, so the lists below show precisely WHO
  // installed and who uninstalled — not just an anonymous device.
  const installVisitors = await db.visitor.findMany({
    where: { sessionId: { in: pwaInstalls.map((p) => p.sessionId) } },
    select: { sessionId: true, email: true },
  });
  const emailBySession = new Map(installVisitors.map((v) => [v.sessionId, v.email]));
  const personLabel = (p: { sessionId: string; device: string | null; browser: string | null; os: string | null }) =>
    emailBySession.get(p.sessionId) ||
    ([p.device, p.browser, p.os].filter(Boolean).join(" · ") || "Anonymous device");

  // "Currently Installed" = every install that hasn't been proven dead via
  // push 410. The push-verifiability split is a sub-breakdown, not a filter:
  //
  //   stillInstalled  — uninstalledAt is null (still on the device, as far
  //                     as we know — push hasn't proven it dead yet)
  //     ├─ verified   — has a pushEndpoint we can reach (notifications on)
  //     └─ noPush     — installed but never enabled notifications; can't
  //                     auto-prune, use the Forget button if stale
  //   uninstalled     — push returned 410 Gone (definitively dead)
  const stillInstalled = pwaInstalls.filter((p) => !p.uninstalledAt);
  const verifiedInstalls = stillInstalled.filter((p) => p.pushEndpoint);
  const noPushInstalls = stillInstalled.filter((p) => !p.pushEndpoint);
  const uninstalled = pwaInstalls.filter((p) => p.uninstalledAt);
  const uninstalledConfirmed = uninstalled.filter((p) => p.uninstallReason !== "inactive-30d").length;

  const totalInstalls = pwaInstalls.length;
  const retentionPct =
    totalInstalls === 0 ? 0 : Math.round((stillInstalled.length / totalInstalls) * 100);

  const activeSubs = pushSubs.filter((s) => s.active);
  const inactiveSubs = pushSubs.filter((s) => !s.active);

  // Country/device breakdowns
  const stillByCountry = topN(stillInstalled.map((p) => p.country));
  const stillByDevice = topN(stillInstalled.map((p) => p.device));
  const allTimeByDevice = topN(pwaInstalls.map((p) => p.device));
  const allTimeByCountry = topN(pwaInstalls.map((p) => p.country));

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">PWA &amp; Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live install count, push subscribers, uninstalls, and a broadcast composer
          </p>
        </div>
        <VerifyInstallsButton />
      </div>

      {!configured ? (
        <p className="rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-700">
          Push is off until VAPID keys are set. Generate a pair with <code>npx web-push generate-vapid-keys</code> and set
          VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT and NEXT_PUBLIC_VAPID_PUBLIC_KEY.
        </p>
      ) : null}
      {sp.sent != null ? (
        <p className="rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700">
          Broadcast sent: {sp.sent} delivered{sp.failed && sp.failed !== "0" ? `, ${sp.failed} failed` : ""}
          {sp.pruned && sp.pruned !== "0" ? `, ${sp.pruned} stale removed` : ""}.
        </p>
      ) : null}
      {sp.error ? <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{sp.error}</p> : null}

      {/* Hero — Still Installed */}
      <section className="relative overflow-hidden rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50/80 via-white to-white p-6 shadow-sm">
        <div className="flex items-center gap-5">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
            <Smartphone className="size-6" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-emerald-700">
              Currently Installed
            </p>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="text-5xl font-extrabold tabular-nums text-zinc-900">
                {stillInstalled.length}
              </span>
              <span className="text-sm text-zinc-600">
                devices with the PWA installed right now
              </span>
            </div>
            <p className="mt-2 text-xs text-zinc-600">
              <strong className="text-emerald-700">{verifiedInstalls.length}</strong> with notifications on
              {" · "}
              <strong className="text-zinc-900">{noPushInstalls.length}</strong> notifications off
              {" · "}
              <strong className="text-zinc-900">{uninstalledConfirmed}</strong> uninstalled (confirmed)
              {" · "}
              <strong className="text-zinc-900">{uninstalled.length - uninstalledConfirmed}</strong> gone quiet (probable)
              {" · "}
              retention: <strong className="text-emerald-700">{retentionPct}%</strong>
            </p>
            <p className="mt-2 text-[11px] text-zinc-500">
              Devices with notifications on get auto-pruned the instant push proves them dead.
              Devices that never enabled notifications are auto-marked uninstalled after{" "}
              <strong>{STALE_NO_PUSH_INSTALL_DAYS} days</strong> with no app open. Both are
              fully automatic — no manual cleanup needed.
            </p>
          </div>
        </div>
      </section>

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard
          icon={<Smartphone className="size-4" />}
          tone="violet"
          label="Installs"
          value={totalInstalls}
        />
        <KpiCard
          icon={<Bell className="size-4" />}
          tone="sky"
          label="Subscribers"
          value={activeSubs.length}
        />
        <KpiCard
          icon={<Bell className="size-4" />}
          tone="emerald"
          label="Inactive"
          value={inactiveSubs.length}
        />
        <KpiCard
          icon={<Users className="size-4" />}
          tone="purple"
          label="Total Subs"
          value={pushSubs.length}
        />
        <KpiCard
          icon={<Bell className="size-4" />}
          tone="amber"
          label="Notifications on"
          value={verifiedInstalls.length}
        />
        <KpiCard
          icon={<XCircle className="size-4" />}
          tone="amber"
          label="Uninstalled"
          value={uninstalled.length}
        />
      </div>

      {/* Broadcast composer */}
      <section className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Send className="size-4 text-brand-torch" />
          <h2 className="text-base font-semibold tracking-tight">Broadcast a push</h2>
        </div>
        <form action={broadcastPushAction} className="mt-4 grid gap-3 sm:grid-cols-2">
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
            <Button type="submit" size="sm" className="gap-1.5" disabled={!configured || activeSubs.length === 0}>
              <Send className="h-3.5 w-3.5" /> Send to {activeSubs.length} subscriber{activeSubs.length === 1 ? "" : "s"}
            </Button>
          </div>
        </form>
        <p className="mt-2 text-xs text-muted-foreground">
          For store announcements use the Announcements page — it tracks delivery and click-through per message.
        </p>
      </section>

      {/* Install funnel + the dated uninstall record */}
      <PwaInsights />

      {/* Country / device split — currently installed */}
      <div className="grid gap-4 lg:grid-cols-2">
        <BreakdownCard
          title="Installed by Country"
          subtitle="Devices with the PWA installed right now"
          icon={<Globe className="size-4 text-emerald-600" />}
          rows={stillByCountry}
          transform={countryName}
        />
        <BreakdownCard
          title="Installed by Device"
          subtitle="Live device split"
          icon={<MonitorSmartphone className="size-4 text-emerald-600" />}
          rows={stillByDevice}
          transform={(s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()}
        />
      </div>

      {/* Lifetime split */}
      <div className="grid gap-4 lg:grid-cols-2">
        <BreakdownCard
          title="All-Time Installs by Device"
          subtitle="Lifetime — includes uninstalled"
          icon={<MonitorSmartphone className="size-4 text-zinc-500" />}
          rows={allTimeByDevice}
          transform={(s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()}
        />
        <BreakdownCard
          title="All-Time Installs by Country"
          subtitle="Lifetime — includes uninstalled"
          icon={<Globe className="size-4 text-zinc-500" />}
          rows={allTimeByCountry}
          transform={countryName}
        />
      </div>

      {/* WHO installed / uninstalled — people first (email when known) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <RecentList
          title={`Installed — who (${stillInstalled.length})`}
          icon={<Smartphone className="size-4 text-emerald-600" />}
          items={stillInstalled.slice(0, 15).map((p) => ({
            id: p.id,
            top: personLabel(p),
            bottom: `${[p.device, p.os].filter(Boolean).join(" · ") || "device"} · ${countryName(p.country ?? "—")}`,
            time: timeAgo(p.lastOpenedAt ?? p.createdAt),
            badge: p.pushEndpoint ? "notifications on" : "installed",
            forgettable: !p.uninstalledAt && !p.pushEndpoint,
          }))}
          emptyMessage="No one has the PWA installed right now."
        />
        <RecentList
          title={`Uninstalled — who (${uninstalled.length})`}
          icon={<Smartphone className="size-4 text-zinc-400" />}
          items={uninstalled.slice(0, 15).map((p) => ({
            id: p.id,
            top: personLabel(p),
            bottom: `${[p.device, p.os].filter(Boolean).join(" · ") || "device"} · ${countryName(p.country ?? "—")}`,
            time: timeAgo(p.uninstalledAt),
            badge: "uninstalled",
          }))}
          emptyMessage="No uninstalls recorded."
        />
      </div>

      {/* Recent push subscribers */}
      <div className="grid gap-4 lg:grid-cols-2">
        <RecentList
          title="Recent Push Subscribers"
          icon={<Bell className="size-4 text-zinc-500" />}
          items={pushSubs.slice(0, 12).map((s) => ({
            id: s.id,
            top: [s.device, s.browser, s.os].filter(Boolean).join(" · ") || "Unknown",
            bottom: countryName(s.country ?? "—"),
            time: timeAgo(s.createdAt),
            badge: s.active ? "active" : "inactive",
          }))}
          emptyMessage="No push subscribers yet — this fills in as customers turn on notifications."
        />
      </div>

      {/* Full subscribers table — desktop */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">All push subscribers</h2>
          <span className="text-xs text-muted-foreground">{pushSubs.length} total</span>
        </div>
        <div className="hidden overflow-hidden rounded-2xl border bg-card lg:block">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-[11px] font-bold uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Device</th>
                <th className="px-4 py-3">Browser</th>
                <th className="px-4 py-3">OS</th>
                <th className="px-4 py-3">Country</th>
                <th className="px-4 py-3">Endpoint</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {pushSubs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-muted-foreground">
                    <Bell className="mx-auto mb-3 size-6 text-muted-foreground/50" />
                    No push subscribers yet.
                  </td>
                </tr>
              ) : (
                pushSubs.map((s) => (
                  <tr key={s.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          s.active
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-zinc-100 text-zinc-500"
                        }`}
                      >
                        {s.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 capitalize">{s.device ?? "—"}</td>
                    <td className="px-4 py-3">{s.browser ?? "—"}</td>
                    <td className="px-4 py-3">{s.os ?? "—"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {countryName(s.country ?? "—")}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-xs text-muted-foreground" title={s.endpoint}>
                      {endpointHost(s.endpoint)}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{timeAgo(s.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <SubscriberToggleButton id={s.id} active={s.active} />
                        <SubscriberDeleteButton id={s.id} />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <div className="space-y-2 lg:hidden">
          {pushSubs.length === 0 ? (
            <div className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground">
              <Bell className="mx-auto mb-3 size-6 text-muted-foreground/50" />
              No push subscribers yet.
            </div>
          ) : (
            pushSubs.map((s) => (
              <div key={s.id} className="rounded-2xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          s.active
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-zinc-100 text-zinc-500"
                        }`}
                      >
                        {s.active ? "Active" : "Inactive"}
                      </span>
                      <p className="truncate text-sm font-semibold capitalize">
                        {[s.device, s.browser].filter(Boolean).join(" · ") || "Unknown"}
                      </p>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {s.os ?? "—"} · {countryName(s.country ?? "—")}
                    </p>
                    <p className="mt-1 truncate text-[11px] text-muted-foreground/70" title={s.endpoint}>
                      {endpointHost(s.endpoint)} · {timeAgo(s.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <SubscriberToggleButton id={s.id} active={s.active} />
                    <SubscriberDeleteButton id={s.id} />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────────

function KpiCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  tone: "violet" | "sky" | "emerald" | "purple" | "amber";
}) {
  const tones: Record<typeof tone, { ring: string; fg: string; bg: string }> = {
    violet: { ring: "ring-rose-100", fg: "text-rose-600", bg: "bg-rose-50" },
    sky: { ring: "ring-sky-100", fg: "text-sky-600", bg: "bg-sky-50" },
    emerald: { ring: "ring-emerald-100", fg: "text-emerald-600", bg: "bg-emerald-50" },
    purple: { ring: "ring-slate-200", fg: "text-slate-700", bg: "bg-slate-100" },
    amber: { ring: "ring-amber-100", fg: "text-amber-600", bg: "bg-amber-50" },
  };
  const t = tones[tone];
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-white p-4 ring-1 ${t.ring}`}>
      <span className={`inline-grid size-9 place-items-center rounded-xl ${t.bg} ${t.fg}`}>
        {icon}
      </span>
      <div className={`mt-2 text-3xl font-extrabold tabular-nums ${t.fg}`}>
        {value.toLocaleString()}
      </div>
      <p className="mt-0.5 text-xs font-medium text-zinc-500">{label}</p>
    </div>
  );
}

function BreakdownCard({
  title,
  subtitle,
  icon,
  rows,
  transform,
}: {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  rows: [string, number][];
  transform?: (raw: string) => string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="flex items-center gap-2">
        {icon}
        <h3 className="text-base font-semibold tracking-tight">{title}</h3>
      </div>
      {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
      <div className="mt-4 divide-y divide-zinc-100">
        {rows.length === 0 ? (
          <p className="py-4 text-xs text-muted-foreground">No data yet.</p>
        ) : (
          rows.map(([label, n]) => (
            <div
              key={label}
              className="flex items-center justify-between py-2.5 text-sm"
            >
              <span className="font-medium text-zinc-900">
                {transform ? transform(label) : label}
              </span>
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-bold tabular-nums text-zinc-700">
                {n}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function RecentList({
  title,
  icon,
  items,
  emptyMessage,
}: {
  title: string;
  icon: React.ReactNode;
  items: {
    id: string;
    top: string;
    bottom: string;
    time: string;
    badge?: string;
    forgettable?: boolean;
  }[];
  emptyMessage: string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="flex items-center gap-2">
        {icon}
        <h3 className="text-base font-semibold tracking-tight">{title}</h3>
      </div>
      <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
        {items.length === 0 ? (
          <li className="py-8 text-center text-xs text-muted-foreground">
            {emptyMessage}
          </li>
        ) : (
          items.map((it) => {
            const badgeTone =
              it.badge === "installed" || it.badge === "active"
                ? "bg-emerald-100 text-emerald-700"
                : it.badge === "unverified"
                  ? "bg-amber-100 text-amber-700"
                  : "bg-zinc-200 text-zinc-500";
            return (
              <li key={it.id} className="rounded-lg bg-zinc-50/80 px-3 py-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-semibold text-zinc-900">{it.top}</p>
                  <div className="flex items-center gap-1.5">
                    {it.badge && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${badgeTone}`}
                      >
                        {it.badge}
                      </span>
                    )}
                    {it.forgettable && <ForgetInstallButton id={it.id} />}
                  </div>
                </div>
                <p className="mt-0.5 text-zinc-500">
                  {it.bottom} ·{" "}
                  <span className="inline-flex items-center gap-0.5">⏱ {it.time}</span>
                </p>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
