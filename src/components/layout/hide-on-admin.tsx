"use client";

import { usePathname } from "next/navigation";

/**
 * Hides storefront chrome (header, footer, promos, popups) on the admin panel.
 * `usePathname()` resolves during SSR in the App Router, so this returns null on
 * the server for /admin routes too — no flash of storefront chrome, no hydration
 * mismatch. Mirrors WHAM, where each chrome component self-hides on /admin.
 */
export function HideOnAdmin({
  children,
  also,
}: {
  children: React.ReactNode;
  /** Extra path prefixes to also hide on (e.g. the focused /account/messages
   *  chat page, which wants the big storefront footer out of the way). */
  also?: string[];
}) {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;
  if (also?.some((p) => pathname?.startsWith(p))) return null;
  return <>{children}</>;
}
