import "server-only";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { canAccessAdminPath } from "@/lib/admin-areas";

export type AdminApiUser = { id: string; email: string; role: string; adminAreas: string[] };

/**
 * Gate for admin API routes. Returns the admin, or a JSON error response the
 * route should return as-is. `areaPath` is the admin page this API serves
 * (e.g. "/admin/orders"), so a STAFF login only reaches the APIs behind the
 * sections it was granted — the same rule the sidebar and pages use.
 *
 *   const gate = await adminApi("/admin/orders");
 *   if (gate instanceof NextResponse) return gate;
 */
export async function adminApi(areaPath: string): Promise<AdminApiUser | NextResponse> {
  const session = await auth();
  const u = session?.user;
  if (!u?.id) return NextResponse.json({ ok: false, error: "Sign in again." }, { status: 401 });
  const role = String(u.role ?? "");
  const areas = u.adminAreas ?? [];
  if (!["STAFF", "ADMIN", "SUPERADMIN"].includes(role) || !canAccessAdminPath(role, areas, areaPath)) {
    return NextResponse.json({ ok: false, error: "You don't have access to this." }, { status: 403 });
  }
  return { id: u.id, email: u.email ?? "", role, adminAreas: areas };
}
