"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  MessageCircle,
  Activity,
  BarChart3,
  ExternalLink,
  FileText,
  FolderTree,
  LayoutDashboard,
  Link2,
  LogOut,
  Wallet,
  Mail,
  Megaphone,
  Package,
  Send,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Ticket,
  UserSearch,
  Users,
  Receipt,
  Star,
} from "lucide-react";
import { signOutAction } from "@/app/admin/actions";
import { SITE } from "@/lib/constants";
import { canAccessAdminPath } from "@/lib/admin-areas";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};
type NavGroup = { title: string; items: NavItem[] };

// Same grouping as the WHAM back-office, pointed at this store's routes
// (parts instead of products, etc.). Every item is filtered through
// canAccessAdminPath, so a STAFF login only sees the areas it was granted.
export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    title: "Commerce",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
      { href: "/admin/invoices", label: "Invoices", icon: Receipt },
      { href: "/admin/settings/payments", label: "Payment Methods", icon: Wallet },
      { href: "/admin/cart-activity", label: "Cart Activities", icon: Activity },
      { href: "/admin/parts", label: "Parts", icon: Package },
      { href: "/admin/reviews", label: "Reviews", icon: Star },
      { href: "/admin/categories", label: "Categories", icon: FolderTree },
      { href: "/admin/promotions", label: "Coupons", icon: Ticket },
      { href: "/admin/customers", label: "Customers", icon: Users },
      { href: "/admin/chat", label: "Chat", icon: MessageCircle },
      { href: "/admin/visitors", label: "Visitors", icon: UserSearch },
    ],
  },
  {
    title: "Content & Reach",
    items: [
      { href: "/admin/blog", label: "Editorial", icon: FileText },
      { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
      { href: "/admin/newsletter", label: "Newsletter", icon: Mail },
      { href: "/admin/email-blast", label: "Email Blast", icon: Send },
      { href: "/admin/campaigns", label: "Campaigns", icon: Link2 },
      { href: "/admin/promoters", label: "Promoters", icon: Users },
    ],
  },
  {
    title: "System",
    items: [
      { href: "/admin/pwa", label: "PWA & Push", icon: Smartphone },
      { href: "/admin/settings", label: "Settings", icon: Settings },
      // Owner-only — auto-hidden for everyone else by the access filter.
      { href: "/admin/users", label: "Team & Access", icon: ShieldCheck },
    ],
  },
];

/**
 * Full sidebar body — used by both the fixed desktop pane and the mobile drawer.
 * Client component reading the live pathname: the admin layout does not
 * re-render on in-app navigation, so a server-passed path would leave the
 * previous page highlighted.
 */
export function AdminSidebarContent({
  role = "SUPERADMIN",
  adminAreas = [],
  pendingReviews = 0,
}: {
  role?: string;
  adminAreas?: string[];
  /** Reviews waiting for approval — shown as a count on the Reviews link. */
  pendingReviews?: number;
}) {
  const pathname = usePathname() ?? "/admin";
  // Show only the sections this user may reach; drop groups left empty.
  const groups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((it) => canAccessAdminPath(role, adminAreas, it.href)),
  })).filter((g) => g.items.length > 0);
  return (
    <div className="flex h-full flex-col">
      <BrandBlock />
      <nav className="flex-1 overflow-y-auto px-3 py-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {groups.map((g) => (
          <NavSection
            key={g.title}
            group={g}
            pathname={pathname}
            counts={{ "/admin/reviews": pendingReviews }}
          />
        ))}
      </nav>
      <SidebarFooter />
    </div>
  );
}

function BrandBlock() {
  return (
    <div className="flex items-center gap-3 border-b border-white/5 px-5 py-5">
      <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/10 p-1.5 ring-1 ring-white/10">
        <Image
          src="/brand/amp-monogram.webp"
          alt={SITE.shortName}
          width={80}
          height={80}
          className="h-9 w-auto max-w-full object-contain"
          priority
        />
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-white">{SITE.name}</p>
        <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-brand-chrome/70">
          ⚙ Admin Panel
        </p>
      </div>
    </div>
  );
}

function NavSection({
  group,
  pathname,
  counts = {},
}: {
  group: NavGroup;
  pathname: string;
  counts?: Record<string, number>;
}) {
  return (
    <div className="mt-3 first:mt-1">
      <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500/80">
        {group.title}
      </p>
      <ul className="space-y-0.5">
        {group.items.map((item) => {
          // Longest-prefix wins, so /admin/settings/payments lights up "Payment
          // Methods" and not "Settings" as well.
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : (pathname === item.href || pathname.startsWith(`${item.href}/`)) &&
                !(item.href === "/admin/settings" && pathname.startsWith("/admin/settings/payments"));
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={
                  active
                    ? "group relative flex items-center gap-2.5 rounded-lg bg-gradient-to-r from-brand-torch to-brand-torch-dark px-3 py-2 text-sm font-semibold text-white shadow-[0_8px_24px_-12px_rgba(200,16,46,0.65)] transition-all"
                    : "group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-zinc-300/80 transition-all hover:bg-white/5 hover:text-white"
                }
              >
                <item.icon
                  className={
                    active
                      ? "size-4 text-white"
                      : "size-4 text-zinc-400 transition-colors group-hover:text-white"
                  }
                />
                <span className="truncate">{item.label}</span>
                {counts[item.href] ? (
                  <span className="ml-auto rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold leading-none text-zinc-900 tabular-nums">
                    {counts[item.href]}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SidebarFooter() {
  return (
    <div className="space-y-1 border-t border-white/5 p-3">
      <Link
        href="/"
        target="_blank"
        className="group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-zinc-300/80 transition-all hover:bg-white/5 hover:text-white"
      >
        <ExternalLink className="size-4 text-zinc-400 transition-colors group-hover:text-white" />
        View Store
      </Link>
      <form action={signOutAction}>
        <button
          type="submit"
          className="group flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-zinc-300/80 transition-all hover:bg-white/5 hover:text-white"
        >
          <LogOut className="size-4 text-zinc-400 transition-colors group-hover:text-white" />
          Logout
        </button>
      </form>
    </div>
  );
}
