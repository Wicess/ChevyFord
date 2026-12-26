import type { ReactNode } from "react";
import { getAdminUser, visibleAreas } from "@/lib/admin-guard";
import { AdminShell } from "@/components/admin/admin-shell";

export const dynamic = "force-dynamic";

/** Authenticated admin panel. Everything in this route group renders inside the
 *  shell and is gated by getAdminUser(). The /admin/login route is a sibling
 *  outside this group, so it is not wrapped. */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await getAdminUser();
  const areas = visibleAreas(user).map((a) => a.slug);

  return (
    <AdminShell
      areas={areas}
      isSuperAdmin={user.role === "SUPERADMIN"}
      user={{ name: user.name, email: user.email, role: user.role }}
    >
      {children}
    </AdminShell>
  );
}
