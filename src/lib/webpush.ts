import "server-only";
import webpush from "web-push";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { SITE_URL } from "@/lib/constants";
import { markInstallsUninstalledByEndpoint } from "@/lib/pwa-installs";

/** True when a VAPID keypair + subject are configured. Push is a no-op otherwise. */
export function pushConfigured(): boolean {
  return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT);
}

let configured = false;
function ensureConfigured() {
  if (configured) return;
  if (!pushConfigured()) return;
  webpush.setVapidDetails(env.VAPID_SUBJECT!, env.VAPID_PUBLIC_KEY!, env.VAPID_PRIVATE_KEY!);
  configured = true;
}

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  icon?: string;
  image?: string;
  tag?: string;
  /** Stamped into the payload so the SW can attribute a click to an announcement. */
  announcementId?: string;
};

export type BroadcastResult = { sent: number; failed: number; pruned: number };

/**
 * Send a push to every active subscription. Dead endpoints (404/410) are marked
 * inactive so the subscriber list stays clean. Returns per-send tallies. When
 * VAPID is unconfigured this is a safe no-op returning zeros.
 */
export async function broadcastPush(payload: PushPayload): Promise<BroadcastResult> {
  if (!pushConfigured()) return { sent: 0, failed: 0, pruned: 0 };
  ensureConfigured();

  const subs = await db.pushSubscription.findMany({ where: { active: true } });
  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url ?? SITE_URL,
    icon: payload.icon ?? "/icons/icon-192.png",
    image: payload.image,
    tag: payload.tag ?? "amp-announcement",
    announcementId: payload.announcementId,
  });

  let sent = 0;
  let failed = 0;
  const deadEndpoints: string[] = [];

  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          body,
        );
        sent++;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          deadEndpoints.push(s.endpoint);
        } else {
          failed++;
        }
      }
    }),
  );

  if (deadEndpoints.length > 0) {
    await db.pushSubscription.updateMany({
      where: { endpoint: { in: deadEndpoints } },
      data: { active: false },
    });
    await markInstallsUninstalledByEndpoint(deadEndpoints);
  }

  return { sent, failed, pruned: deadEndpoints.length };
}

export type VerifyResult = { checked: number; alive: number; pruned: number; skippedApple: number };

/**
 * "Verify installs": send a silent probe to every active subscription. A
 * 404/410 means the app was removed or notifications were revoked, so the row
 * is deactivated and its install marked uninstalled (confirmed). The service
 * worker ignores `__silent` payloads, so nobody sees a notification.
 *
 * Apple endpoints are skipped on purpose: Safari withdraws push permission
 * from sites that send pushes without showing a notification, so probing
 * iPhones would kill the very subscriptions we're checking. Dead iPhone
 * subscriptions are still pruned the next time a real broadcast bounces.
 */
export async function verifyAllSubscriptions(): Promise<VerifyResult> {
  if (!pushConfigured()) return { checked: 0, alive: 0, pruned: 0, skippedApple: 0 };
  ensureConfigured();
  const subs = await db.pushSubscription.findMany({
    where: { active: true },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  const isApple = (e: string) => /(^|\.)push\.apple\.com\//.test(e.replace(/^https?:\/\//, ""));
  const probeable = subs.filter((s) => !isApple(s.endpoint));
  const probe = JSON.stringify({ __silent: true, t: Date.now() });
  let alive = 0;
  const dead: string[] = [];
  await Promise.allSettled(
    probeable.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, probe, { TTL: 0 });
        alive++;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.endpoint);
      }
    }),
  );
  if (dead.length > 0) {
    await db.pushSubscription.updateMany({ where: { endpoint: { in: dead } }, data: { active: false } });
    await markInstallsUninstalledByEndpoint(dead);
  }
  return { checked: probeable.length, alive, pruned: dead.length, skippedApple: subs.length - probeable.length };
}
