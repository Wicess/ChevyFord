import Link from "next/link";
import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { formatPrice, cn } from "@/lib/utils";
import { PageHeader, StatusPill } from "@/components/admin/ui";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "action", label: "Needs action" },
  { key: "paid", label: "Paid" },
  { key: "shipped", label: "Shipped" },
] as const;

function whereFor(filter: string): Prisma.OrderWhereInput {
  switch (filter) {
    case "action":
      return { paymentDetailsState: { in: ["AWAITING_DETAILS", "DETAILS_SENT", "PROOF_SUBMITTED"] } };
    case "paid":
      return { paidAt: { not: null } };
    case "shipped":
      return { status: { in: ["SHIPPED", "DELIVERED"] } };
    default:
      return {};
  }
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  await requirePath("/admin/orders");
  const { filter = "all" } = await searchParams;

  const orders = await db.order.findMany({
    where: whereFor(filter),
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      number: true,
      email: true,
      totalCents: true,
      status: true,
      paymentDetailsState: true,
      rail: true,
      createdAt: true,
    },
  });

  return (
    <div>
      <PageHeader title="Orders" subtitle="Manual-rail payment lifecycle and fulfillment." />

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={`/admin/orders?filter=${f.key}`}
            className={cn(
              "rounded-full border px-3 py-1 text-sm transition-colors",
              filter === f.key
                ? "border-accent bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-muted",
            )}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {orders.length === 0 ? (
        <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
          No orders match this filter.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Order</th>
                <th className="px-4 py-2.5 font-medium">Customer</th>
                <th className="px-4 py-2.5 font-medium">Total</th>
                <th className="px-4 py-2.5 font-medium">Payment</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Placed</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {orders.map((o) => (
                <tr key={o.number} className="hover:bg-muted/30">
                  <td className="px-4 py-2.5">
                    <Link
                      href={`/admin/orders/${o.number}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {o.number}
                    </Link>
                  </td>
                  <td className="max-w-[220px] truncate px-4 py-2.5 text-muted-foreground">
                    {o.email}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">{formatPrice(o.totalCents)}</td>
                  <td className="px-4 py-2.5">
                    <StatusPill status={o.paymentDetailsState} />
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusPill status={o.status} />
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {o.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
