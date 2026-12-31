import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { sanitizeAdminPath, verifyAdminLoginToken } from "@/lib/admin-login";
import { canAccessAdminPath } from "@/lib/admin-areas";
import { adminLinkSignInAction } from "./actions";
import { AutoSubmit } from "./auto-submit";

export const metadata: Metadata = {
  title: "Opening admin…",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLinkPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string; to?: string }>;
}) {
  const { t: token } = await searchParams;
  const payload = verifyAdminLoginToken(token);
  const target = sanitizeAdminPath(payload?.path);

  // Already signed in as an admin who can see the target? Skip straight there —
  // repeat taps in a browser that still holds the session never re-auth.
  const session = await auth();
  if (
    session?.user &&
    canAccessAdminPath(session.user.role, session.user.adminAreas ?? [], target)
  ) {
    redirect(target);
  }

  // Invalid or expired link → hand off to the normal login, keeping the intent.
  if (!payload || !token) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-bold uppercase tracking-wide">Link expired</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          This sign-in link is invalid or has expired. Sign in once and you&apos;ll stay signed in
          on this device.
        </p>
        <div className="mt-6">
          <Button asChild>
            <Link href={`/admin/login?from=${encodeURIComponent(target)}`}>Go to sign in</Link>
          </Button>
        </div>
      </div>
    );
  }

  // Valid token → POST it to sign in (a bare GET can't authenticate, so
  // link-preview crawlers are harmless). The form auto-submits for a seamless
  // tap-through; the button is the no-JS / manual fallback.
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="font-display text-3xl font-bold uppercase tracking-wide">Opening admin…</h1>
      <p className="mt-3 text-sm text-muted-foreground">Signing you in — one moment.</p>
      <form action={adminLinkSignInAction} className="mt-6">
        <input type="hidden" name="token" value={token} />
        <AutoSubmit />
        <Button type="submit" size="lg">
          Continue to admin
        </Button>
      </form>
    </div>
  );
}
