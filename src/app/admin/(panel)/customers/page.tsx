import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { CustomersManager, type CustomerRow } from "@/components/admin/customers-manager";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  await requirePath("/admin/customers");
  // Deduped contact directory (one row per email), most-recent buyers first.
  // Loaded in full for instant client-side search/filter; capped so a large
  // list can't blow up the page (revisit with server-side paging past this).
  const customers = await db.customer.findMany({
    orderBy: [{ lastOrderAt: "desc" }, { createdAt: "desc" }],
    take: 2000,
  });

  const rows: CustomerRow[] = customers.map((c) => ({
    id: c.id,
    email: c.email,
    name: c.name,
    phone: c.phone,
    city: c.city,
    region: c.region,
    country: c.country,
    orderCount: c.orderCount,
    totalSpentCents: c.totalSpentCents,
    lastOrderAt: c.lastOrderAt ? c.lastOrderAt.toISOString() : null,
    smsConsent: c.smsConsent,
    notes: c.notes,
  }));

  const withPhone = rows.filter((r) => (r.phone ?? "").trim().length > 0).length;
  const smsReady = rows.filter((r) => r.smsConsent).length;

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Customers</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Everyone who&rsquo;s placed an order or written in, deduped by email. Edit or delete a
          contact, and mark who&rsquo;s cleared for SMS to grow your list.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Contacts" value={rows.length} />
        <Stat label="With phone" value={withPhone} />
        <Stat label="SMS-ready" value={smsReady} accent />
      </div>

      <CustomersManager initial={rows} />
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className={`mt-1 text-2xl font-bold ${accent ? "text-brand-torch" : ""}`}>{value}</p>
    </div>
  );
}
