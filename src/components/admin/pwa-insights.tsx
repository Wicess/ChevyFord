import Link from "next/link";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import { UNINSTALL_REASONS, type UninstallReason } from "@/lib/pwa-installs";

/**
 * Two admin sections for the PWA page:
 *  1. Install funnel (last 30 days) — banner shown → accepted / iPhone guide →
 *     installed, against confirmed and probable uninstalls.
 *  2. Uninstall record — one row per uninstall: who, device, where, when it was
 *     installed and last opened, how long they kept it, notifications, orders,
 *     and HOW the uninstall was detected (confirmed vs probable).
 * Server component; a handful of indexed reads on page load.
 */

const DAY = 24 * 60 * 60 * 1000;

function fmtDate(d: Date | null | undefined): string {
  return d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
}

function osBucket(os: string | null | undefined): "iPhone" | "Android" | "Other" {
  if (os === "iOS") return "iPhone";
  if (os === "Android") return "Android";
  return "Other";
}

export async function PwaInsights() {
  const since = new Date(Date.now() - 30 * DAY);
  const [events, uninstalls] = await Promise.all([
    db.pwaEvent.findMany({
      where: { createdAt: { gte: since } },
      select: { type: true, detail: true, os: true },
    }),
    db.pwaInstall.findMany({
      where: { uninstalledAt: { not: null } },
      orderBy: { uninstalledAt: "desc" },
      take: 100,
    }),
  ]);

  // ── Funnel counts ────────────────────────────────────────────────────────
  const count = (type: string, filter?: (e: (typeof events)[number]) => boolean) =>
    events.filter((e) => e.type === type && (!filter || filter(e))).length;
  const byOs = (type: string, bucket: string) => count(type, (e) => osBucket(e.os) === bucket);
  const shown = count("prompt_shown");
  const shownSuccess = count("prompt_shown", (e) => e.detail === "success");
  const acceptedAndroid = count("prompt_accepted");
  const iosGuide = count("ios_guide_opened");
  const dismissed = count("prompt_dismissed");
  const installed = count("installed");
  const reinstalled = count("reinstalled");
  const confirmedGone = count("uninstalled", (e) => e.detail === "push-gone" || e.detail === "browser-reprompt");
  const probableGone = count("uninstalled", (e) => e.detail === "inactive-30d");
  const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "—");

  // ── Uninstall record: stitch person, location, orders ───────────────────
  const sessions = uninstalls.map((u) => u.sessionId);
  const [visitors, orders] = await Promise.all([
    db.visitor.findMany({
      where: { sessionId: { in: sessions } },
      select: { id: true, sessionId: true, email: true, ipCity: true, ipRegion: true },
    }),
    db.order.groupBy({
      by: ["sessionId"],
      where: { sessionId: { in: sessions } },
      _count: { _all: true },
      _sum: { totalCents: true },
    }),
  ]);
  const visitorBy = new Map(visitors.map((v) => [v.sessionId, v]));
  const ordersBy = new Map(orders.map((o) => [o.sessionId, o]));

  return (
    <>
      <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-bold">Install funnel · last 30 days</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          What the install banner does, and how many installs it turns into.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Banner shown" value={shown} sub={`${shownSuccess} on order confirmation`} />
          <Stat
            label="Android: tapped Install"
            value={acceptedAndroid}
            sub={`${pct(acceptedAndroid, byOs("prompt_shown", "Android"))} of Android views`}
          />
          <Stat
            label="iPhone: opened the guide"
            value={iosGuide}
            sub={`${pct(iosGuide, byOs("prompt_shown", "iPhone"))} of iPhone views`}
          />
          <Stat label="Closed the banner" value={dismissed} sub={`${pct(dismissed, shown)} of views`} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat
            label="Installed"
            value={installed}
            sub={`${byOs("installed", "iPhone")} iPhone · ${byOs("installed", "Android")} Android`}
            tone="good"
          />
          <Stat label="Came back (reinstalled)" value={reinstalled} tone="good" />
          <Stat label="Uninstalled (confirmed)" value={confirmedGone} tone="bad" />
          <Stat
            label="Gone quiet (probable)"
            value={probableGone}
            sub="No notifications, not opened 30+ days"
          />
        </div>
      </section>

      <section className="rounded-2xl border bg-card shadow-sm">
        <div className="border-b px-5 py-4 sm:px-6">
          <h2 className="text-base font-bold">Uninstall record</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Every uninstall we know of, newest first. &ldquo;Confirmed&rdquo; means we have proof the
            app is gone; &ldquo;Probable&rdquo; means it hasn&rsquo;t been opened in 30+ days and has
            no notifications to check.
          </p>
        </div>
        {uninstalls.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-muted-foreground">No uninstalls recorded.</p>
        ) : (
          <ul className="divide-y">
            {uninstalls.map((u) => {
              const v = visitorBy.get(u.sessionId);
              const o = ordersBy.get(u.sessionId);
              const reason = (u.uninstallReason ?? "") as UninstallReason;
              const info = UNINSTALL_REASONS[reason];
              const lastSeen = u.lastOpenedAt ?? u.createdAt;
              const keptDays = Math.max(0, Math.round((lastSeen.getTime() - u.createdAt.getTime()) / DAY));
              const where = [v?.ipCity, v?.ipRegion, u.country].filter(Boolean).join(", ");
              const who = v?.email || [u.device, u.os].filter(Boolean).join(" · ") || "Anonymous device";
              return (
                <li key={u.id} className="grid gap-2 px-5 py-4 text-sm sm:grid-cols-[1.4fr_1fr_1fr] sm:gap-4 sm:px-6">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {v ? (
                        <Link href={`/admin/visitors/${v.id}`} className="hover:underline">
                          {who}
                        </Link>
                      ) : (
                        who
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[u.os, u.browser, u.device].filter(Boolean).join(" · ")}
                      {where ? ` · ${where}` : ""}
                    </p>
                    <span
                      className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        info?.confirmed ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {info?.label ?? "Uninstalled (reason not recorded)"}
                    </span>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs sm:block sm:space-y-1">
                    <div>
                      <dt className="inline text-muted-foreground">Installed </dt>
                      <dd className="inline font-medium">{fmtDate(u.createdAt)}</dd>
                    </div>
                    <div>
                      <dt className="inline text-muted-foreground">Last opened </dt>
                      <dd className="inline font-medium">{fmtDate(u.lastOpenedAt)}</dd>
                    </div>
                    <div>
                      <dt className="inline text-muted-foreground">Detected </dt>
                      <dd className="inline font-medium">{fmtDate(u.uninstalledAt)}</dd>
                    </div>
                    <div>
                      <dt className="inline text-muted-foreground">Kept </dt>
                      <dd className="inline font-medium">{keptDays} day{keptDays === 1 ? "" : "s"}</dd>
                    </div>
                  </dl>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs sm:block sm:space-y-1">
                    <div>
                      <dt className="inline text-muted-foreground">Notifications </dt>
                      <dd className="inline font-medium">{u.notificationsAcceptedAt ? "were on" : "never on"}</dd>
                    </div>
                    <div>
                      <dt className="inline text-muted-foreground">Orders </dt>
                      <dd className="inline font-medium">
                        {o ? `${o._count._all} · ${formatPrice(o._sum.totalCents ?? 0)}` : "none"}
                      </dd>
                    </div>
                  </dl>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: number;
  sub?: string;
  tone?: "good" | "bad";
}) {
  return (
    <div className="rounded-xl border bg-background p-3.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={`mt-1 text-2xl font-bold tabular-nums ${
          tone === "good" ? "text-emerald-700" : tone === "bad" ? "text-rose-700" : "text-foreground"
        }`}
      >
        {value.toLocaleString()}
      </p>
      {sub ? <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{sub}</p> : null}
    </div>
  );
}
