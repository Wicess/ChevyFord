"use client";

import { usePathname } from "next/navigation";

/**
 * Hides storefront chrome (header, footer, promos, popups) on the admin panel.
 * `usePathname()` resolves during SSR in the App Router, so this returns null on
 * the server for /admin routes too — no flash of storefront chrome, no hydration
 * mismatch. Mirrors WHAM, where each chrome component self-hides on /admin.
 */
export function HideOnAdmin({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;
  return <>{children}</>;
}
