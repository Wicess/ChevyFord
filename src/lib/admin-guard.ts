import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import {
  ADMIN_AREAS,
  canAccessAdminPath,
  firstAllowedAdminPath,
  type AdminArea,
} from "@/lib/admin-areas";
import type { UserRole } from "@prisma/client";

export type AdminUser = {
  id: string;
  email: string;
  name?: string | null;
  role: UserRole;
  adminAreas: string[];
};

/** Resolve the signed-in admin user, or redirect to login. Any admin role
 *  (STAFF/ADMIN/SUPERADMIN) passes; area checks happen per section. */
export async function getAdminUser(): Promise<AdminUser> {
  const session = await auth();
  const user = session?.user;
  if (!user?.id) redirect("/admin/login");
  if (!["STAFF", "ADMIN", "SUPERADMIN"].includes(user.role)) {
    // A customer who somehow reached /admin — send them home.
    redirect("/");
  }
  return {
    id: user.id,
    email: user.email ?? "",
    name: user.name,
    role: user.role,
    adminAreas: user.adminAreas ?? [],
  };
}

/** Guard a specific admin page by its path. Redirects a user who lacks the
 *  area to somewhere they can see (or login). Call at the top of each page. */
export async function requirePath(pathname: string): Promise<AdminUser> {
  const user = await getAdminUser();
  if (!canAccessAdminPath(user.role, user.adminAreas, pathname)) {
    redirect(firstAllowedAdminPath(user.adminAreas));
  }
  return user;
}

/** The admin areas this user may see — for building the sidebar. */
export function visibleAreas(user: AdminUser): AdminArea[] {
  return ADMIN_AREAS.filter((a) =>
    canAccessAdminPath(user.role, user.adminAreas, a.prefixes[0] ?? "/admin"),
  );
}
