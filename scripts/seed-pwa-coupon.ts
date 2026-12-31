/**
 * Seed the reusable app-install reward coupon (AMPAPP5 — 5% off, unlimited).
 * Idempotent. Run: pnpm tsx --env-file=.env.local scripts/seed-pwa-coupon.ts
 */
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
async function main() {
  const code = "AMPAPP5";
  const c = await db.coupon.upsert({
    where: { code },
    update: { type: "PERCENT", value: 5, isActive: true, maxRedemptions: null, minSubtotalCents: 0, appliesTo: [] },
    create: { code, type: "PERCENT", value: 5, isActive: true, maxRedemptions: null, minSubtotalCents: 0, appliesTo: [], perUserLimit: 999 },
  });
  console.log("seeded coupon:", c.code, c.type, c.value + "%", "active:", c.isActive, "maxRedemptions:", c.maxRedemptions);
}
main().finally(() => db.$disconnect());
