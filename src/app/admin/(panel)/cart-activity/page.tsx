import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import { PageHeader } from "@/components/admin/ui";
import { IdleRefresh } from "@/components/admin/idle-refresh";
import { ShoppingBag, Plus, Minus, X, LogIn, CheckCircle2 } from "lucide-react";
import type { CartEventType } from "@prisma/client";

export const dynamic = "force-dynamic";

const META: Record<CartEventType, { label: string; icon: typeof Plus; className: string }> = {
  ADD: { label: "Added", icon: Plus, className: "text-emerald-500" },
  REMOVE: { label: "Removed", icon: Minus, className: "text-amber-500" },
  QTY_CHANGE: { label: "Qty changed", icon: ShoppingBag, className: "text-muted-foreground" },
  CLEAR: { label: "Cleared cart", icon: X, className: "text-destructive" },
  CHECKOUT_STARTED: { label: "Started checkout", icon: LogIn, className: "text-primary" },
  CHECKOUT_ABANDONED: { label: "Abandoned", icon: X, className: "text-destructive" },
  CHECKOUT_COMPLETED: { label: "Completed order", icon: CheckCircle2, className: "text-emerald-500" },
};

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl tabular-nums">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export default async function CartActivityPage() {
  await requirePath("/admin/cart-activity");
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [events, byType, recent] = await Promise.all([
    db.cartEvent.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    db.cartEvent.groupBy({ by: ["type"], _count: { _all: true }, where: { createdAt: { gte: since } } }),
    db.cartEvent.count({ where: { createdAt: { gte: since } } }),
  ]);

  const count = (t: CartEventType) => byType.find((b) => b.type === t)?._count._all ?? 0;
  const started = count("CHECKOUT_STARTED");
  const completed = count("CHECKOUT_COMPLETED");
  const convRate = started > 0 ? Math.round((completed / started) * 100) : 0;

  return (
    <div>
      <IdleRefresh />
      <PageHeader title="Cart Activity" subtitle="Live cart funnel — last 24 hours. Auto-refreshes while this tab is active." />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Events (24h)" value={recent} />
        <Stat label="Adds" value={count("ADD")} />
        <Stat label="Checkouts started" value={started} />
        <Stat label="Completed" value={completed} hint={started > 0 ? `${convRate}% of starts` : undefined} />
      </div>

      {events.length === 0 ? (
        <div className="grid place-items-center rounded-lg border bg-card py-16 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <p className="mt-4 font-medium">No cart activity yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Adds, removals and checkouts from the storefront appear here.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Event</th>
                <th className="px-4 py-2.5 font-medium">Item</th>
                <th className="px-4 py-2.5 font-medium">Cart</th>
                <th className="px-4 py-2.5 font-medium">Where</th>
                <th className="px-4 py-2.5 font-medium">When</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {events.map((e) => {
                const m = META[e.type];
                const Icon = m.icon;
                return (
                  <tr key={e.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1.5">
                        <Icon className={`h-3.5 w-3.5 ${m.className}`} /> {m.label}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {e.title ? (
                        <>
                          <span className="line-clamp-1">{e.title}</span>
                          {e.priceCents != null ? (
                            <span className="text-xs text-muted-foreground">{formatPrice(e.priceCents)}{e.quantity ? ` ×${e.quantity}` : ""}</span>
                          ) : null}
                        </>
                      ) : e.orderNumber ? (
                        <span className="font-mono text-xs">{e.orderNumber}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                      {e.itemCount != null ? `${e.itemCount} item${e.itemCount === 1 ? "" : "s"}` : "—"}
                      {e.subtotalCents != null ? ` · ${formatPrice(e.subtotalCents)}` : ""}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">
                      {[e.city, e.region, e.country].filter(Boolean).join(", ") || "—"}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{e.createdAt.toLocaleString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
