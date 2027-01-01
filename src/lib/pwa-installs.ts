import "server-only";
import { db } from "@/lib/db";

/**
 * How long a no-push install can go without being opened before we assume the
 * app was removed. Installs with notifications on are governed strictly by
 * push instead (a 404/410 from the push service proves it's gone).
 */
export const STALE_NO_PUSH_INSTALL_DAYS = 30;

/**
 * How an uninstall was learned. Two are proof; the 30-day rule is a guess: an
 * install with no notifications can't be checked, so a month without opening
 * it is read as "probably removed" (it may just be unused).
 */
export const UNINSTALL_REASONS = {
  "push-gone": { label: "Confirmed: notifications bounced", confirmed: true },
  "browser-reprompt": { label: "Confirmed: browser offered to install again", confirmed: true },
  "inactive-30d": { label: `Probable: not opened in ${STALE_NO_PUSH_INSTALL_DAYS}+ days`, confirmed: false },
} as const;
export type UninstallReason = keyof typeof UNINSTALL_REASONS;

export type PwaEventInput = { sessionId?: string | null; type: string; detail?: string | null; os?: string | null };

/** Append to the install/uninstall log. Best-effort: never breaks the caller. */
export async function logPwaEvents(events: PwaEventInput[]): Promise<void> {
  if (events.length === 0) return;
  await db.pwaEvent
    .createMany({
      data: events.map((e) => ({
        sessionId: e.sessionId ?? null,
        type: e.type,
        detail: e.detail?.slice(0, 200) ?? null,
        os: e.os?.slice(0, 40) ?? null,
      })),
    })
    .catch(() => {});
}

/** Stamp an uninstall onto the Visitor rows too (the visitor timeline shows it). */
async function stampVisitors(sessionIds: string[], at: Date): Promise<void> {
  if (sessionIds.length === 0) return;
  await db.visitor
    .updateMany({ where: { sessionId: { in: sessionIds }, pwaUninstalledAt: null }, data: { pwaUninstalledAt: at } })
    .catch(() => {});
}

/**
 * Mark installs uninstalled when they have no push subscription AND haven't
 * been opened in the window. Idempotent, and a single cheap indexed query when
 * there's nothing to do, so it's safe to run on each admin page view (that is
 * the only trigger; there's no cron keeping the database awake for it).
 */
export async function markStaleInstallsUninstalled(): Promise<number> {
  const cutoff = new Date(Date.now() - STALE_NO_PUSH_INSTALL_DAYS * 24 * 60 * 60 * 1000);
  const now = new Date();
  const staleWhere = {
    uninstalledAt: null,
    pushEndpoint: null,
    OR: [{ lastOpenedAt: { lt: cutoff } }, { AND: [{ lastOpenedAt: null }, { createdAt: { lt: cutoff } }] }],
  };
  const stale = await db.pwaInstall.findMany({ where: staleWhere, select: { sessionId: true, os: true } });
  if (stale.length === 0) return 0;
  const result = await db.pwaInstall.updateMany({
    where: staleWhere,
    data: { uninstalledAt: now, uninstallReason: "inactive-30d" satisfies UninstallReason },
  });
  await logPwaEvents(stale.map((s) => ({ sessionId: s.sessionId, type: "uninstalled", detail: "inactive-30d", os: s.os })));
  await stampVisitors(stale.map((s) => s.sessionId), now);
  return result.count;
}

/** A push endpoint returned 404/410: the app (or its notification permission)
 *  is gone. Mark the linked installs uninstalled, confirmed. */
export async function markInstallsUninstalledByEndpoint(deadEndpoints: string[]): Promise<void> {
  if (deadEndpoints.length === 0) return;
  const now = new Date();
  const where = { pushEndpoint: { in: deadEndpoints }, uninstalledAt: null };
  const installs = await db.pwaInstall.findMany({ where, select: { sessionId: true, os: true } });
  if (installs.length === 0) return;
  await db.pwaInstall.updateMany({
    where,
    data: { uninstalledAt: now, notificationsEnabled: false, uninstallReason: "push-gone" satisfies UninstallReason },
  });
  await logPwaEvents(installs.map((i) => ({ sessionId: i.sessionId, type: "uninstalled", detail: "push-gone", os: i.os })));
  await stampVisitors(installs.map((i) => i.sessionId), now);
}
