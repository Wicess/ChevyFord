import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { verifyOrderLoginToken } from "@/lib/order-login";
import { signInWithTokenAction } from "../actions";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AccountLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const email = verifyOrderLoginToken(token);

  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      {email ? (
        <>
          <h1 className="font-display text-3xl font-bold uppercase tracking-wide">Welcome back</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            You&apos;re signing in as <span className="font-medium text-foreground">{email}</span>.
          </p>
          {/* One click (POST), not an auto-GET, so an email client prefetching
              the link can't sign anyone in. */}
          <form action={signInWithTokenAction} className="mt-6">
            <input type="hidden" name="token" value={token} />
            <Button type="submit" size="lg">
              Access my account
            </Button>
          </form>
        </>
      ) : (
        <>
          <h1 className="font-display text-3xl font-bold uppercase tracking-wide">Link expired</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            This sign-in link is invalid or has expired. Request a fresh one from your account page.
          </p>
          <div className="mt-6">
            <Button asChild>
              <Link href="/account">Go to account</Link>
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
