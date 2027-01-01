import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { sendBlastShift, verifyBlastDelivery } from "@/lib/email-blast";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const schema = z.object({ action: z.enum(["send-next", "verify"]) });

/** POST /api/admin/email-blast/[id] — "Send next N" or "Verify delivery". */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await requirePath("/admin/email-blast");
  const { id } = await ctx.params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });

  if (parsed.data.action === "verify") {
    const r = await verifyBlastDelivery(id);
    return NextResponse.json(r, { status: r.ok ? 200 : 502 });
  }
  const shift = await sendBlastShift(id);
  return NextResponse.json({ ok: true, shift });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await requirePath("/admin/email-blast");
  const { id } = await ctx.params;
  await db.emailBlast.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
