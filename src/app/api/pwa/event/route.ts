import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { markVisitorMilestone } from "@/lib/analytics";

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

  after(async () => {
    try {
      await db.pwaEvent.create({ data: { sessionId, type: d.type, detail: d.detail ?? null, os: d.os ?? null } });
      if (sessionId && (d.type === "installed" || d.type === "reinstalled")) {
        await db.pwaInstall.upsert({
          where: { sessionId },
          create: { sessionId, os: d.os ?? null, country, lastOpenedAt: new Date() },
          update: { os: d.os ?? null, country, uninstalledAt: null, lastOpenedAt: new Date() },
        });
      }
      if (d.type === "installed" || d.type === "reinstalled") await markVisitorMilestone(sessionId, "pwa-install");
      if (d.type === "uninstalled") await markVisitorMilestone(sessionId, "pwa-uninstall");
      if (sessionId && d.type === "uninstalled") {
        await db.pwaInstall.updateMany({ where: { sessionId }, data: { uninstalledAt: new Date(), uninstallReason: d.detail ?? null } });
      }
    } catch {
      /* best-effort analytics */
    }
  });
  return NextResponse.json({ ok: true });
}
