/**
 * Build the CRM (Customer rows) from existing orders — one contact per email,
 * with order counts, lifetime spend and the latest "ordered from" location.
 * Idempotent: it recomputes each contact from scratch from the orders, keeping
 * any name/phone/notes/SMS consent an admin already set.
 *
 *   pnpm tsx --env-file=.env.local scripts/backfill-customers.ts [--dry]
 */
import { db } from "../src/lib/db";

async function main() {
  const dry = process.argv.includes("--dry");
  const orders = await db.order.findMany({
    where: { hiddenFromStats: false },
    orderBy: { createdAt: "asc" },
    select: {
      email: true, shipFullName: true, phone: true, totalCents: true, createdAt: true,
      ipCity: true, ipRegion: true, ipCountry: true,
    },
  });
  const byEmail = new Map<string, typeof orders>();
  for (const o of orders) {
    const e = o.email.trim().toLowerCase();
    if (!e) continue;
    byEmail.set(e, [...(byEmail.get(e) ?? []), o]);
  }
  let created = 0, updated = 0;
  for (const [email, list] of byEmail) {
    const last = list[list.length - 1];
    const stats = {
      orderCount: list.length,
      totalSpentCents: list.reduce((s, o) => s + o.totalCents, 0),
      firstOrderAt: list[0].createdAt,
      lastOrderAt: last.createdAt,
      city: last.ipCity, region: last.ipRegion, country: last.ipCountry,
    };
    const existing = await db.customer.findUnique({ where: { email } });
    if (dry) { existing ? updated++ : created++; continue; }
    if (existing) {
      await db.customer.update({
        where: { email },
        data: { ...stats, name: existing.name ?? last.shipFullName, phone: existing.phone ?? last.phone },
      });
      updated++;
    } else {
      await db.customer.create({ data: { email, name: last.shipFullName, phone: last.phone, source: "order", ...stats } });
      created++;
    }
  }
  console.log(`${dry ? "[dry] " : ""}${byEmail.size} emails → ${created} created, ${updated} updated`);
}
main().finally(() => db.$disconnect());
