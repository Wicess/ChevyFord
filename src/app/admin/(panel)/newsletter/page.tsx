import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function NewsletterPage() {
  await requirePath("/admin/newsletter");
  const [active, total, subs] = await Promise.all([
    db.newsletterSubscriber.count({ where: { active: true } }),
    db.newsletterSubscriber.count(),
    db.newsletterSubscriber.findMany({
      orderBy: { createdAt: "desc" },
      take: 300,
      select: { id: true, email: true, name: true, active: true, source: true, createdAt: true },
    }),
  ]);

  return (
    <div className="max-w-3xl">
      <PageHeader title="Newsletter" subtitle="Subscribers captured across the storefront." />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:max-w-sm">
        <StatCard label="Active" value={active} accent />
        <StatCard label="Total" value={total} />
      </div>

      {subs.length === 0 ? (
        <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">No subscribers yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Email</th>
                <th className="px-4 py-2.5 font-medium">Source</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {subs.map((s) => (
                <tr key={s.id} className="hover:bg-muted/30">
                  <td className="px-4 py-2.5">
                    {s.email}
                    {s.name ? <span className="text-muted-foreground"> · {s.name}</span> : null}
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">{s.source ?? "—"}</td>
                  <td className="px-4 py-2.5">{s.active ? "Active" : "Unsubscribed"}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {s.createdAt.toLocaleDateString("en-US")}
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
