import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import { PageHeader, StatCard } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

/**
 * Customers are derived from orders (deduped by email) rather than a separate
 * model — every buyer is an order. Paid totals count only orders that reached
 * PAID. A dedicated CRM model + consent tracking can layer on later.
 */
export default async function CustomersPage() {
  await requirePath("/admin/customers");

  const grouped = await db.order.groupBy({
    by: ["email"],
    _count: { _all: true },
    _sum: { totalCents: true },
    _max: { createdAt: true },
    orderBy: { _max: { createdAt: "desc" } },
    take: 300,
  });

  // Paid revenue per email (separate pass; groupBy can't filter per-aggregate cheaply here).
  const paid = await db.order.groupBy({
    by: ["email"],
    where: { paidAt: { not: null } },
    _sum: { totalCents: true },
    _count: { _all: true },
  });
  const paidByEmail = new Map(paid.map((p) => [p.email, p]));

  return (
    <div>
      <PageHeader title="Customers" subtitle="Deduped from orders by email." />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:max-w-xs">
        <StatCard label="Customers" value={grouped.length} />
        <StatCard label="With paid orders" value={paidByEmail.size} accent />
      </div>

      {grouped.length === 0 ? (
        <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">No customers yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Email</th>
                <th className="px-4 py-2.5 font-medium">Orders</th>
                <th className="px-4 py-2.5 font-medium">Paid orders</th>
                <th className="px-4 py-2.5 font-medium">Paid total</th>
                <th className="px-4 py-2.5 font-medium">Last order</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {grouped.map((g) => {
                const p = paidByEmail.get(g.email);
                return (
                  <tr key={g.email} className="hover:bg-muted/30">
                    <td className="max-w-[260px] truncate px-4 py-2.5">{g.email}</td>
                    <td className="px-4 py-2.5 tabular-nums">{g._count._all}</td>
                    <td className="px-4 py-2.5 tabular-nums">{p?._count._all ?? 0}</td>
                    <td className="px-4 py-2.5 tabular-nums">
                      {formatPrice(p?._sum.totalCents ?? 0)}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {g._max.createdAt?.toLocaleDateString("en-US") ?? "—"}
                    </td>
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
