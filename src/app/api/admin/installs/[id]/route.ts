import { NextResponse } from "next/server";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";

/**
 * Hard-delete a PwaInstall row. Used by admin to clear orphaned installs
 * that never enabled notifications, so they can't be auto-pruned via the
 * push 410 path.
 */
export async function DELETE(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requirePath("/admin/pwa");
  const { id } = await params;
  await db.pwaInstall.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
