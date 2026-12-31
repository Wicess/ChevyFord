import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import { PageHeader, StatCard, StatusPill } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

async function getStats() {
  const [
    needsAction,
    paidAgg,
    ordersToday,
    activeParts,
    draftParts,
    recent,
  ] = await Promise.all([
    db.order.count({
      where: { paymentDetailsState: { in: ["AWAITING_DETAILS", "DETAILS_SENT", "PROOF_SUBMITTED"] } },
    }),
    db.order.aggregate({
      where: { paidAt: { not: null } },
      _sum: { totalCents: true },
      _count: true,
    }),
    db.order.count({
      where: { createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } },
    }),
    db.part.count({ where: { active: true } }),
    db.part.count({ where: { active: false } }),
    db.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        number: true,
        email: true,
        totalCents: true,
        status: true,
        paymentDetailsState: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    needsAction,
    revenueCents: paidAgg._sum.totalCents ?? 0,
    paidCount: paidAgg._count,
    ordersToday,
    activeParts,
    draftParts,
    recent,
  };
}

export default async function AdminDashboard() {
  await requirePath("/admin");
  const s = await getStats();

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="American Muscle Parts Direct — store overview."
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Needs action"
          value={s.needsAction}
          hint="Orders awaiting payment steps"
          accent={s.needsAction > 0}
        />
        <StatCard
          label="Revenue (paid)"
          value={formatPrice(s.revenueCents)}
          hint={`${s.paidCount} paid order${s.paidCount === 1 ? "" : "s"}`}
        />
        <StatCard label="Orders today" value={s.ordersToday} />
        <StatCard
          label="Catalog"
          value={s.activeParts}
          hint={`${s.draftParts} draft / inactive`}
        />
      </div>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg uppercase tracking-wide">Recent orders</h2>
          <Link href="/admin/orders" className="text-sm text-primary hover:underline">
            View all →
          </Link>
        </div>

        {s.recent.length === 0 ? (
          <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
            No orders yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Order</th>
                  <th className="px-4 py-2.5 font-medium">Customer</th>
                  <th className="px-4 py-2.5 font-medium">Total</th>
                  <th className="px-4 py-2.5 font-medium">Payment</th>
                  <th className="px-4 py-2.5 font-medium">Placed</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {s.recent.map((o) => (
                  <tr key={o.number} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/admin/orders/${o.number}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {o.number}
                      </Link>
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-2.5 text-muted-foreground">
                      {o.email}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">{formatPrice(o.totalCents)}</td>
                    <td className="px-4 py-2.5">
                      <StatusPill status={o.paymentDetailsState} />
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {o.createdAt.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
