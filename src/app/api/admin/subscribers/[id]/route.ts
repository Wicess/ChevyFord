import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requirePath } from "@/lib/admin-guard";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requirePath("/admin/pwa");
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const active = typeof body?.active === "boolean" ? body.active : undefined;
  if (active === undefined) {
    return NextResponse.json({ ok: false, error: "active required" }, { status: 422 });
  }
  await db.pushSubscription.update({ where: { id }, data: { active } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requirePath("/admin/pwa");
  const { id } = await params;
  await db.pushSubscription.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
