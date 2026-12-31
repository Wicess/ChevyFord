import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Package, LogOut, Car, MessageCircle, ChevronRight } from "lucide-react";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import { CONTACT_EMAIL } from "@/lib/constants";
import { GARAGE_COOKIE, parseVehicle } from "@/lib/garage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TrackOrderForm } from "@/components/account/track-order-form";
import { PageHeader, SectionHeading } from "@/components/layout/page-header";
import { requestLoginLinkAction, signOutAction } from "./actions";

export const metadata: Metadata = {
  title: "My Account",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

const STATUS_TONE: Record<string, string> = {
  PAID: "text-emerald-600",
  CONFIRMED: "text-emerald-600",
  SHIPPED: "text-sky-600",
  DELIVERED: "text-emerald-600",
  CANCELLED: "text-muted-foreground",
  REFUNDED: "text-muted-foreground",
  PENDING: "text-amber-600",
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string }>;
}) {
  const [session, sp, cookieStore] = await Promise.all([auth(), searchParams, cookies()]);
  const email = session?.user?.email ?? null;

  if (email) return <Dashboard email={email} name={session!.user!.name ?? null} cookieStore={cookieStore} />;

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <PageHeader
        eyebrow="Account"
        title="My account"
        description="Track an order by its number, or sign in with your email to see all your orders, invoices and conversations."
      />

      {/* Track a single order without signing in. */}
      <div className="mt-8 rounded-lg border border-border bg-card p-5">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">
          Track an order
        </h2>
        <div className="mt-3">
          <TrackOrderForm />
        </div>
      </div>

      {/* Passwordless sign-in. */}
      <div className="mt-6 rounded-lg border border-border bg-card p-5">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">
          Sign in to your account
        </h2>
        {sp.sent ? (
          <p className="mt-3 rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">
            If that email has orders with us, we&apos;ve sent a sign-in link. Check your inbox.
          </p>
        ) : (
          <form action={requestLoginLinkAction} className="mt-3 space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                inputMode="email"
                required
                placeholder="you@email.com"
                autoComplete="email"
              />
            </div>
            {sp.error === "email" ? (
              <p className="text-sm text-destructive">Enter a valid email address.</p>
            ) : sp.error === "rate" ? (
              <p className="text-sm text-destructive">Too many requests — try again in a few minutes.</p>
            ) : null}
            <Button type="submit">Email me a sign-in link</Button>
            <p className="text-xs text-muted-foreground">
              No password needed — we&apos;ll email you a secure link.
            </p>
          </form>
        )}
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Need help? Email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">
          {CONTACT_EMAIL}
        </a>{" "}
        or use the chat button.
      </p>
    </div>
  );
}

async function Dashboard({
  email,
  name,
  cookieStore,
}: {
  email: string;
  name: string | null;
  cookieStore: Awaited<ReturnType<typeof cookies>>;
}) {
  const orders = await db.order.findMany({
    where: { email: { equals: email, mode: "insensitive" } },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      number: true,
      createdAt: true,
      status: true,
      paymentDetailsState: true,
      totalCents: true,
      shipCity: true,
      shipState: true,
      _count: { select: { items: true } },
    },
  });

  const vehicle = parseVehicle(cookieStore.get(GARAGE_COOKIE)?.value);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 md:py-14">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase tracking-wide">
            {name ? `Hi, ${name.split(" ")[0]}` : "My account"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{email}</p>
        </div>
        <form action={signOutAction}>
          <Button type="submit" variant="outline" size="sm">
            <LogOut className="mr-1.5 h-4 w-4" />
            Sign out
          </Button>
        </form>
      </div>

      {/* Saved vehicle */}
      {vehicle ? (
        <div className="mt-6 flex items-center gap-3 rounded-lg border border-border bg-card p-4">
          <Car className="h-5 w-5 shrink-0 text-primary" />
          <div className="flex-1">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Your garage</p>
            <p className="font-medium">
              {vehicle.year} {vehicle.make} {vehicle.model}
            </p>
          </div>
          <Link
            href={`/parts/${vehicle.make.toLowerCase()}/${vehicle.model.toLowerCase().replace(/\s+/g, "-")}`}
            className="text-sm font-medium text-primary hover:underline"
          >
            Shop parts
          </Link>
        </div>
      ) : null}

      {/* Messages — the full-page chat (same conversation as the floating widget). */}
      <Link
        href="/account/messages"
        className="mt-6 flex items-center gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-accent"
      >
        <MessageCircle className="h-5 w-5 shrink-0 text-primary" />
        <div className="flex-1">
          <p className="font-medium">Messages</p>
          <p className="text-xs text-muted-foreground">
            Chat with our team and keep your invoices in one place
          </p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Link>

      {/* Orders */}
      <SectionHeading className="mt-9">Order history</SectionHeading>
      {orders.length === 0 ? (
        <div className="mt-3 rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
          No orders yet.{" "}
          <Link href="/parts" className="font-medium text-primary hover:underline">
            Start shopping →
          </Link>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {orders.map((o) => (
            <li key={o.number} className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Link
                    href={`/orders/${o.number}`}
                    className="font-mono text-sm font-semibold hover:text-primary hover:underline"
                  >
                    {o.number}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {o.createdAt.toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}{" "}
                    · {o._count.items} item{o._count.items === 1 ? "" : "s"}
                    {o.shipCity && o.shipState ? ` · ${o.shipCity}, ${o.shipState}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatPrice(o.totalCents)}</p>
                  <p
                    className={`text-xs font-medium ${STATUS_TONE[o.status] ?? "text-muted-foreground"}`}
                  >
                    {o.status.toLowerCase()}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-4 border-t border-border pt-3 text-sm">
                <Link href={`/orders/${o.number}`} className="flex items-center gap-1 text-primary hover:underline">
                  <Package className="h-3.5 w-3.5" />
                  View order
                </Link>
                <a
                  href={`/orders/${o.number}/invoice`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  Invoice
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Questions about an order? Use the chat button — your history is linked to {email}.
      </p>
    </div>
  );
}
