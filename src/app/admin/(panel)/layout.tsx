import type { ReactNode } from "react";
import { getAdminUser } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { AdminSidebarContent } from "@/components/admin/admin-sidebar";
import { AdminMobileTopbar } from "@/components/admin/admin-mobile-topbar";
import { AdminWatermark } from "@/components/admin/admin-watermark";
import { Wic3Signature } from "@/components/admin/wic3-signature";

export const dynamic = "force-dynamic";

/**
 * Authenticated admin panel — same chrome as the WHAM back-office: fixed dark
 * sidebar on desktop, fixed top bar + slide-in drawer on phones, drifting
 * watermark behind the content. Everything in this route group is gated by
 * getAdminUser(); /admin/login is a sibling outside the group.
 */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await getAdminUser();

  // Reviews waiting for approval show as a count on the Reviews link. One
  // indexed read per admin page load — no polling, so Neon can still sleep.
  // An order review is one row per part but one card on the page, so count
  // each order once.
  const pendingReviews = await db.review
    .findMany({ where: { status: "PENDING" }, select: { id: true, orderId: true }, take: 500 })
    .then((rows) => new Set(rows.map((r) => r.orderId ?? r.id)).size)
    .catch(() => 0);

  const sidebar = (
    <AdminSidebarContent
      role={user.role}
      adminAreas={user.adminAreas}
      pendingReviews={pendingReviews}
    />
  );

  return (
    <div className="admin-light relative min-h-screen overflow-hidden bg-zinc-50 font-sans text-zinc-900 [color-scheme:light]">
      <AdminWatermark />

      {/* Desktop fixed sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-brand-carbon text-zinc-200 lg:block">
        {sidebar}
      </aside>

      {/* Mobile topbar with drawer */}
      <AdminMobileTopbar>{sidebar}</AdminMobileTopbar>

      {/* Offset to clear the desktop sidebar AND the mobile fixed topbar (h-14);
          relative + z-10 so it sits above the fixed watermark. */}
      <div className="relative z-10 flex min-h-screen flex-col pt-14 lg:pl-64 lg:pt-0">
        <div className="flex-1">{children}</div>
        <Wic3Signature />
      </div>
    </div>
  );
}
