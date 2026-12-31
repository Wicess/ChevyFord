import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Attribute a push-notification click to its announcement (CTR). */
export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const announcementId = (raw as { announcementId?: string })?.announcementId;
  const sessionId = req.cookies.get("amp_sid")?.value ?? null;
  if (announcementId) {
    after(async () => {
      try {
        await db.$transaction(async (tx) => {
          await tx.announcement.update({ where: { id: announcementId }, data: { clickCount: { increment: 1 } } });
          await tx.notificationClick.create({ data: { announcementId, sessionId } });
        });
      } catch {
        /* announcement may be gone */
      }
    });
  }
  return NextResponse.json({ ok: true });
}
