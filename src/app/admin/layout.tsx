import type { ReactNode } from "react";
import type { Metadata } from "next";

// Admin is private: never indexed, always dynamic (session-dependent). This
// outer layout wraps BOTH the login page and the authenticated panel, so it
// does no auth itself — the shell + guard live in (panel)/layout.tsx, which
// the login route (a sibling, outside the group) escapes.
export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
