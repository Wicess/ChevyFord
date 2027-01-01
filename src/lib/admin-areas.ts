/**
 * Admin-panel access areas. A STAFF (restricted sub-admin) user is granted a
 * subset of these; ADMIN/SUPERADMIN get everything. Used to filter the sidebar
 * and to guard routes. Edge-safe: pure functions, no DB, no secrets.
 *
 * Nothing is accessible to STAFF unless the owner explicitly grants the area —
 * including the dashboard/analytics. Each entry below is individually
 * assignable on the Team & Access page (/admin/users).
 *
 * Adding a new admin section means adding its path prefix here, or it silently
 * falls through to the "dashboard" area in areaForPath().
 */
export type AdminArea = { slug: string; label: string; prefixes: string[] };

export const ADMIN_AREAS: AdminArea[] = [
  // Bare /admin (the dashboard) is mapped to this area in areaForPath().
  { slug: "dashboard", label: "Dashboard & Analytics", prefixes: ["/admin/analytics"] },
  { slug: "orders", label: "Orders & Invoices", prefixes: ["/admin/orders", "/admin/invoices"] },
  { slug: "payments", label: "Payment Methods", prefixes: ["/admin/settings/payments"] },
  // Parts catalog + per-part fitment editor + categories + review moderation.
  {
    slug: "catalog",
    label: "Catalog & Fitment",
    prefixes: ["/admin/parts", "/admin/categories", "/admin/vehicles", "/admin/reviews"],
  },
  { slug: "customers", label: "Customers", prefixes: ["/admin/customers"] },
  // Its own area, not folded into "customers": reading a customer list and
  // reading their private conversations are different levels of trust.
  { slug: "messages", label: "Customer Messages", prefixes: ["/admin/chat"] },
  { slug: "visitors", label: "Visitors", prefixes: ["/admin/visitors"] },
  { slug: "cart", label: "Cart Activity", prefixes: ["/admin/cart-activity"] },
  { slug: "promotions", label: "Promotions", prefixes: ["/admin/promotions", "/admin/campaigns", "/admin/promoters"] },
  { slug: "content", label: "Blog & Content", prefixes: ["/admin/blog", "/admin/announcements"] },
  { slug: "newsletter", label: "Newsletter & Email", prefixes: ["/admin/newsletter", "/admin/email-blast"] },
  { slug: "pwa", label: "PWA & Push", prefixes: ["/admin/pwa"] },
  // "settings" matches /admin/settings but NOT /admin/settings/payments —
  // that longer prefix belongs to the "payments" area (longest match wins).
  { slug: "settings", label: "Settings", prefixes: ["/admin/settings"] },
];

export const ADMIN_AREA_SLUGS = ADMIN_AREAS.map((a) => a.slug);

/** The area a given /admin path belongs to. Bare /admin → "dashboard". */
export function areaForPath(pathname: string): string {
  if (pathname === "/admin") return "dashboard";
  const matches = ADMIN_AREAS.flatMap((a) => a.prefixes.map((p) => ({ slug: a.slug, p })))
    .filter((m) => pathname === m.p || pathname.startsWith(m.p + "/"))
    .sort((a, b) => b.p.length - a.p.length);
  return matches[0]?.slug ?? "dashboard";
}

/**
 * Can this user reach this /admin path?
 *  · SUPERADMIN → everything.
 *  · ADMIN → everything except user management (/admin/users).
 *  · STAFF → ONLY the areas explicitly granted to them (dashboard included).
 *  · anyone else → no.
 */
export function canAccessAdminPath(
  role: string,
  adminAreas: string[],
  pathname: string,
): boolean {
  if (role === "SUPERADMIN") return true;
  const isUsers = pathname === "/admin/users" || pathname.startsWith("/admin/users/");
  if (role === "ADMIN") return !isUsers;
  if (role === "STAFF") {
    if (isUsers) return false;
    return adminAreas.includes(areaForPath(pathname));
  }
  return false;
}

/** Where to send a STAFF user who lands somewhere they can't access — their
 *  first granted section, or the storefront if they have none. */
export function firstAllowedAdminPath(adminAreas: string[]): string {
  if (adminAreas.includes("dashboard")) return "/admin";
  for (const a of ADMIN_AREAS) {
    if (adminAreas.includes(a.slug)) return a.prefixes[0];
  }
  return "/";
}
