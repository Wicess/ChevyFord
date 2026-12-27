/**
 * Take the catalog live.
 *
 *   pnpm tsx --env-file=.env.local -r tsconfig-paths/register scripts/go-live.ts
 *   # add --dry to preview without writing
 *
 * Activates every sellable part (active: true) so it appears on the storefront
 * and in the sitemap. A part is "sellable" if it has a price > 0 and at least
 * one image — parts missing either are left as drafts and reported, so we never
 * publish a broken product page. Idempotent: re-running only flips parts that
 * still need it.
 */
import { db } from "@/lib/db";

const DRY = process.argv.includes("--dry");

async function main() {
  const parts = await db.part.findMany({
    select: {
      id: true,
      name: true,
      slug: true,
      active: true,
      priceCents: true,
      _count: { select: { images: true, fitments: true } },
    },
    orderBy: { name: "asc" },
  });

  const sellable = parts.filter((p) => p.priceCents > 0 && p._count.images > 0);
  const notSellable = parts.filter((p) => !(p.priceCents > 0 && p._count.images > 0));
  const toActivate = sellable.filter((p) => !p.active);
  const noFitment = sellable.filter((p) => p._count.fitments === 0);

  // eslint-disable-next-line no-console
  console.log(
    `Catalog: ${parts.length} parts · ${sellable.length} sellable · ${toActivate.length} to activate${DRY ? " (dry run)" : ""}`,
  );

  if (notSellable.length) {
    // eslint-disable-next-line no-console
    console.log(`\n⚠️  ${notSellable.length} NOT activated (no price and/or no image):`);
    for (const p of notSellable) {
      // eslint-disable-next-line no-console
      console.log(
        `   · ${p.name} — price ${(p.priceCents / 100).toFixed(2)}, images ${p._count.images}`,
      );
    }
  }

  if (noFitment.length) {
    // eslint-disable-next-line no-console
    console.log(
      `\nℹ️  ${noFitment.length} sellable parts have NO fitment rows (they go live but won't appear on vehicle hubs).`,
    );
  }

  if (!DRY && toActivate.length) {
    const res = await db.part.updateMany({
      where: { id: { in: toActivate.map((p) => p.id) } },
      data: { active: true },
    });
    // eslint-disable-next-line no-console
    console.log(`\n✅ Activated ${res.count} parts.`);
  } else if (!toActivate.length) {
    // eslint-disable-next-line no-console
    console.log("\n✅ Nothing to activate — all sellable parts already live.");
  }

  const liveNow = await db.part.count({ where: { active: true } });
  // eslint-disable-next-line no-console
  console.log(`\nLive parts now: ${liveNow}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error("❌", err instanceof Error ? err.message : err);
    process.exit(1);
  });
