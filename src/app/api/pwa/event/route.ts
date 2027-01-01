import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { markVisitorMilestone } from "@/lib/analytics";
import { parseUserAgent } from "@/lib/user-agent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  type: z.enum(["prompt_shown", "prompt_accepted", "prompt_dismissed", "ios_guide_opened", "installed", "uninstalled", "reinstalled"]),
  detail: z.string().max(200).optional(),
  os: z.string().max(60).optional(),
});

/** PWA lifecycle analytics: records a PwaEvent and keeps a PwaInstall row per
 *  session (for the admin install dashboard). Edge geo from Vercel headers. */
export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const d = parsed.data;
  const sessionId = req.cookies.get("amp_sid")?.value ?? null;
  const country = req.headers.get("x-vercel-ip-country");
  // OS/device/browser from the user agent, not the client's navigator.platform
  // ("Linux armv81", "iPhone") — the funnel buckets by iOS / Android.
  const ua = parseUserAgent(req.headers.get("user-agent"));
  const os = ua.os;

  after(async () => {
    try {
      if (d.type === "installed" || d.type === "reinstalled") {
        if (!sessionId) return;
        const existing = await db.pwaInstall.findUnique({
          where: { sessionId },
          select: { uninstalledAt: true, lastOpenedAt: true },
        });
        // The app reports "installed" every time it opens standalone. For an
        // install we already know about that's just a heartbeat: refresh
        // lastOpenedAt (at most every 12h) and log nothing, so the funnel
        // counts real installs and an app open costs at most one write.
        if (existing && !existing.uninstalledAt) {
          const stale = !existing.lastOpenedAt || Date.now() - existing.lastOpenedAt.getTime() > 12 * 3600 * 1000;
          if (stale) await db.pwaInstall.update({ where: { sessionId }, data: { lastOpenedAt: new Date() } });
          return;
        }
        const type = existing ? "reinstalled" : "installed";
        await db.pwaEvent.create({ data: { sessionId, type, detail: d.detail ?? null, os } });
        await db.pwaInstall.upsert({
          where: { sessionId },
          create: { sessionId, os, device: ua.device, browser: ua.browser, country, lastOpenedAt: new Date() },
          update: { os, device: ua.device, browser: ua.browser, country, uninstalledAt: null, uninstallReason: null, lastOpenedAt: new Date() },
        });
        await markVisitorMilestone(sessionId, "pwa-install");
        return;
      }

      if (d.type === "uninstalled") {
        // The browser offered to install again, so the app is gone (proof).
        const reason = d.detail ?? "browser-reprompt";
        await db.pwaEvent.create({ data: { sessionId, type: d.type, detail: reason, os } });
        if (sessionId) {
          await db.pwaInstall.updateMany({
            where: { sessionId, uninstalledAt: null },
            data: { uninstalledAt: new Date(), uninstallReason: reason },
          });
        }
        await markVisitorMilestone(sessionId, "pwa-uninstall");
        return;
      }

      await db.pwaEvent.create({ data: { sessionId, type: d.type, detail: d.detail ?? null, os } });
    } catch {
      /* best-effort analytics */
    }
  });
  return NextResponse.json({ ok: true });
}
