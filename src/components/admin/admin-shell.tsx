"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Users,
  MessageSquare,
  Activity,
  FileText,
  Mail,
  CreditCard,
  Settings,
  ShieldCheck,
  Menu,
  LogOut,
  Receipt,
  ShoppingBag,
  Megaphone,
  Ticket,
  Send,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { signOutAction } from "@/app/admin/actions";

type NavItem = { href: string; label: string; icon: LucideIcon; area: string };

// area must match a slug in lib/admin-areas. The server passes the slugs this
// user may see; items whose area isn't granted are filtered out.
const NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, area: "dashboard" },
  { href: "/admin/analytics", label: "Analytics", icon: Activity, area: "dashboard" },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCart, area: "orders" },
  { href: "/admin/invoices", label: "Invoices", icon: Receipt, area: "orders" },
  { href: "/admin/parts", label: "Catalog", icon: Package, area: "catalog" },
  { href: "/admin/promotions", label: "Promotions", icon: Ticket, area: "promotions" },
  { href: "/admin/customers", label: "Customers", icon: Users, area: "customers" },
  { href: "/admin/chat", label: "Messages", icon: MessageSquare, area: "messages" },
  { href: "/admin/visitors", label: "Visitors", icon: Activity, area: "visitors" },
  { href: "/admin/cart-activity", label: "Cart Activity", icon: ShoppingBag, area: "cart" },
  { href: "/admin/blog", label: "Content", icon: FileText, area: "content" },
  { href: "/admin/announcements", label: "Announcements", icon: Megaphone, area: "content" },
  { href: "/admin/newsletter", label: "Newsletter", icon: Mail, area: "newsletter" },
  { href: "/admin/email-blast", label: "Email Blast", icon: Send, area: "newsletter" },
  { href: "/admin/pwa", label: "PWA & Push", icon: Smartphone, area: "pwa" },
  { href: "/admin/settings/payments", label: "Payments", icon: CreditCard, area: "payments" },
  { href: "/admin/settings", label: "Settings", icon: Settings, area: "settings" },
];

export type AdminShellProps = {
  areas: string[];
  isSuperAdmin: boolean;
  user: { name?: string | null; email: string; role: string };
  children: React.ReactNode;
};

function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-0.5">
      {items.map(({ href, label, icon: Icon }) => {
        const active =
          href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ areas, isSuperAdmin, user, children }: AdminShellProps) {
  const [open, setOpen] = useState(false);
  const items = NAV.filter((n) => areas.includes(n.area));
  if (isSuperAdmin) {
    items.push({ href: "/admin/users", label: "Team & Access", icon: ShieldCheck, area: "users" });
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="px-3 py-4">
        <Link href="/admin" className="font-display text-lg uppercase tracking-wide">
          AMP <span className="text-primary">Admin</span>
        </Link>
      </div>
      <div className="flex-1 overflow-y-auto px-2">
        <NavLinks items={items} onNavigate={() => setOpen(false)} />
      </div>
      <div className="border-t p-3">
        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        <p className="mb-2 text-[10px] uppercase tracking-wider text-muted-foreground/70">
          {user.role}
        </p>
        <form action={signOutAction}>
          <Button type="submit" variant="outline" size="sm" className="w-full justify-start gap-2">
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </Button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 border-r lg:block">{sidebar}</aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="flex items-center gap-3 border-b px-4 py-3 lg:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Open admin menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0">
              <SheetTitle className="sr-only">Admin navigation</SheetTitle>
              {sidebar}
            </SheetContent>
          </Sheet>
          <span className="font-display text-base uppercase tracking-wide">
            AMP <span className="text-primary">Admin</span>
          </span>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
