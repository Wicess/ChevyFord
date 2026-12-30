/**
 * Read-only: export every part (plus category, fitment and images) to one JSON file per part, so
 * research agents work from the listing's own data without database access.
 *   pnpm tsx --env-file=.env.local -r tsconfig-paths/register scripts/export-parts.ts [outDir]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { db } from "@/lib/db";

async function main() {
  const out = process.argv[2] ?? "content-work/parts";
  mkdirSync(out, { recursive: true });
  const parts = await db.part.findMany({
    where: { active: true },
    orderBy: { slug: "asc" },
    include: { category: true, images: { orderBy: { position: "asc" } }, fitments: { include: { vehicle: true } } },
  });
  for (const p of parts) {
    writeFileSync(
      join(out, `${p.slug}.json`),
      JSON.stringify(
        {
          slug: p.slug,
          name: p.name,
          category: p.category?.name ?? null,
          condition: p.condition,
          brand: p.brand,
          mpn: p.mpn,
          oemPartNumber: p.oemPartNumber,
          priceCents: p.priceCents,
          offRoadOnly: p.offRoadOnly,
          carbEo: p.carbEo,
          shortDescription: p.shortDescription,
          description: p.description,
          specs: p.specs,
          installNotes: p.installNotes,
          warranty: p.warranty,
          imageCount: p.images.length,
          fitments: p.fitments.map((f) => ({
            make: f.vehicle.make,
            model: f.vehicle.model,
            year: f.vehicle.year,
            generation: f.vehicle.generation,
            trim: f.vehicle.trim,
            engine: f.vehicle.engine,
            notes: f.notes,
          })),
        },
        null,
        1,
      ),
    );
  }
  console.log(`exported ${parts.length} parts to ${out}`);
  process.exit(0);
}
main();
