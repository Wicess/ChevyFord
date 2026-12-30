/**
 * Split the oversized "Body & Exterior" category (70 parts) into four
 * shopper-friendly sub-categories so people find panels fast:
 *
 *   Hoods                 · hoods / bonnets (OEM, carbon, ram-air, cowl)
 *   Roofs & Tops          · Targa tops, T-tops, removable hardtops, roof panels,
 *                           transparent tops, convertible-top assemblies
 *   Fenders & Body Panels · fenders, quarter panels, widebody kits, fender vents,
 *                           B-pillars, generic body panels / part-outs
 *   Bumpers & Aero        · bumpers/covers, spoilers/wings, splitters/lips/chins,
 *                           diffusers, ground effects
 *
 * Two door panels move to Interior (interior door trim, not exterior).
 * Once reassigned, the now-empty "Body & Exterior" category row is deleted.
 *
 *   pnpm tsx --env-file=.env.local scripts/split-body-exterior.ts          # dry run
 *   pnpm tsx --env-file=.env.local scripts/split-body-exterior.ts --apply  # write
 *
 * Every slug below was placed by reading the individual listing (title +
 * description), not the title alone.
 */
import { db } from "@/lib/db";
import { slugify } from "@/lib/utils";

const APPLY = process.argv.includes("--apply");

/** New category rows (each a real SEO hub with unique, accurate copy). */
const NEW_CATEGORIES = [
  {
    name: "Hoods",
    description:
      "Hoods and bonnets for Chevrolet and Ford — OEM steel, carbon-fiber, ram-air and cowl styles for Corvette and Mustang. Compatible fitments listed per part.",
    metaTitle: "Corvette & Mustang Hoods — OEM & Carbon Fiber",
    metaDescription:
      "Shop OEM, carbon-fiber and ram-air hoods for Corvette (C5–C8) and Mustang (S197–S650). Road-tested, shipped to all 50 states.",
  },
  {
    name: "Roofs & Tops",
    description:
      "Corvette Targa tops, T-tops, removable hardtops, transparent roof panels and convertible-top assemblies — genuine OEM and composite, in verified condition.",
    metaTitle: "Corvette Targa Tops, T-Tops & Roof Panels",
    metaDescription:
      "OEM Corvette Targa tops, transparent roofs, T-tops and removable hardtops for C3–C8. Hard-to-find panels in checked condition, shipped nationwide.",
  },
  {
    name: "Fenders & Body Panels",
    description:
      "Fenders, quarter panels, widebody conversions, fender vents and body panels for Corvette and Mustang — OEM and carbon-fiber, fitment listed per part.",
    metaTitle: "Corvette & Mustang Fenders & Body Panels",
    metaDescription:
      "Front and rear fenders, widebody kits, quarter panels and body panels for Corvette (C5–C8) and Mustang. OEM and carbon, shipped to all 50 states.",
  },
  {
    name: "Bumpers & Aero",
    description:
      "Bumpers and bumper covers, spoilers and wings, front splitters, lips, chins, diffusers and ground effects for Corvette and Mustang — OEM and carbon-fiber aero.",
    metaTitle: "Corvette & Mustang Bumpers, Spoilers & Aero",
    metaDescription:
      "Front and rear bumpers, spoilers, splitters, diffusers and ground effects for Corvette (C5–C8) and Mustang. OEM and carbon aero, shipped nationwide.",
  },
] as const;

/** slug → destination category name. */
const ASSIGN: Record<string, string> = {
  // ── Hoods ──
  "1999-chevrolet-corvette-hood": "Hoods",
  "2003-50th-anniversary-corvette-hood-for-sale": "Hoods",
  "2005-2013-chevy-corvette-c6-whipple-supercharger-fiberglass-hood-orang": "Hoods",
  "2013-14-mustang-gt-stock-hood": "Hoods",
  "selling-this-great-condition-corvette-c7-z51-hood-still-has-everything": "Hoods",
  "2018-2023-ford-mustang-hood-oem-condition": "Hoods",
  "oem-take-off-2024-2026-ford-mustang-dark-horse-gt-hood-oxford-white": "Hoods",
  "carbon-creations-c6-corvette-hood": "Hoods",
  "corvette-c6-carbon-hood-zr": "Hoods",
  "for-sale-c6-carbon-fiber-hood": "Hoods",
  "ford-mustang-carbon-fiber-hood-sparco-2015-2017-gth-style-gt": "Hoods",
  "for-sale-2018-2023-ford-mustang-ram-air-double-sided-carbon-fiber-hood": "Hoods",
  "i-have-a-gt500-style-hood-for-sale-for-a-2015-2017-mustang-hood-is-pai": "Hoods",
  "mustang-bonnet-s550-2015-2017": "Hoods",
  "05-09-ford-mustang-oem-factory-used-p3-windveil-blue-hood-no-scoop": "Hoods",

  // ── Roofs & Tops ──
  "carbon-fiber-roof-c6-corvette-z06-zr1-brand-new": "Roofs & Tops",
  "2014-2019-chevrolet-corvette-c7-carbon-fiber-targa-top-roof-panel": "Roofs & Tops",
  "2014-2015-2016-2017-2018-2019-c7-corvette-clear-glass-transparent-roof": "Roofs & Tops",
  "c7-corvette-removable-roof-panel-targa-top-visible-carbon-fiber-oem-gm": "Roofs & Tops",
  "c7-corvette-targa-top-roof-laguna-blue-2014-2019-oem-excellent-conditi": "Roofs & Tops",
  "c7-corvette-targa-top-roof-white-2014-2019-oem-excellent-condition": "Roofs & Tops",
  "oem-c7-corvette-2014-2019-transparent-targa-top": "Roofs & Tops",
  "oem-transparent-roof-flawless": "Roofs & Tops",
  "2014-2019-chevrolet-corvette-c7-z06-oem-black-targa-top-roof-panel-ass": "Roofs & Tops",
  "oem-c8-corvette-targa-top-roof": "Roofs & Tops",
  "c3-corvette-t-top": "Roofs & Tops",
  "c6-corvette-oem-poly-transparent-top": "Roofs & Tops",
  "90-96-corvette-c4-convertible-hardtop-available-for-sale": "Roofs & Tops",
  "mint-1984-1985-chevrolet-c4-corvette-targa-top-gm-top-removable-glass": "Roofs & Tops",
  "new-c8-corvette-roof-panel-gph-paint-code-red-mist-metallic-tint-coat": "Roofs & Tops",
  "oem-c4-corvette-removable-convertible-hard-top-roof-1986-1996": "Roofs & Tops",
  "pristine-transparent-c6-targa-top": "Roofs & Tops",
  "10-14-mustang-convertible-top-complete-with-cylinders-lines-and-pump-s": "Roofs & Tops",

  // ── Fenders & Body Panels ──
  "1973-1979-ford-f100-f150-f250-rust-free-parts-hood-fenders-tailgate": "Fenders & Body Panels",
  "c6-z06-true-carbon-fiber-front-passenger-fender": "Fenders & Body Panels",
  "06-13-corvette-c6-z06-quarter-panel-set-conversion-widebody": "Fenders & Body Panels",
  "corvette-c7-fenders-in-very-good-condition-with-no-scratches-no-dents-": "Fenders & Body Panels",
  "c7-z06-carbon-flash-fender-vent": "Fenders & Body Panels",
  "excellent-condition-c7-corvette-wide-z06-body-fenders-2014-2019-oem-gr": "Fenders & Body Panels",
  "2014-c7-stingray-z51-part-out-price-dropped": "Fenders & Body Panels",
  "2017-c7-still-in-perfect-shape": "Fenders & Body Panels",
  "oem-2019-corvette-zr1-rear-fenders-with-carbon-brake-vent-for-sale": "Fenders & Body Panels",
  "c5-corvette-carbon-fiber-widebody": "Fenders & Body Panels",
  "c5-z06-corvette-creationz-widebody-fenders": "Fenders & Body Panels",
  "c6-corvette-oem-wide-body": "Fenders & Body Panels",
  "c6-corvette-coupe-oem-wide": "Fenders & Body Panels",
  "oem-c6-z06-rear-widebody-fenders": "Fenders & Body Panels",
  "oem-pair-c6-z06-front-fenders": "Fenders & Body Panels",
  "used-set-of-945-garage-front-wide-body-25mm-over-fenders-for-the-c6-co": "Fenders & Body Panels",
  "corvette-c8-pillar-b-carbon-100-perfect": "Fenders & Body Panels",
  "1969-oem-ford-mustang-front-left-right-fenders-original": "Fenders & Body Panels",

  // ── Bumpers & Aero ──
  "c5-corvette-front-lip": "Bumpers & Aero",
  "2003-04-ford-mustang-svt-cobra-oem-spoiler": "Bumpers & Aero",
  "14-19-chevrolet-corvette-c7-z06": "Bumpers & Aero",
  "2014-2019-chevy-corvette-z06-oem-front": "Bumpers & Aero",
  "2014-2019-corvette-z06-c7-rear-bumper": "Bumpers & Aero",
  "c7-z06-stage-3-carbon-flash-rear-spoiler-with-winglets-and-clear-exten": "Bumpers & Aero",
  "2021-2022-2023-chevrolet-corvette-front-bumper-oem": "Bumpers & Aero",
  "2024-2025-2026-ford-mustang-coupe-rear-end-spoiler-wing-used-oem-pr3bc": "Bumpers & Aero",
  "87-90-mustang-gt-full-ground-effects-set-good-black-paint-ford-oem-see": "Bumpers & Aero",
  "anderson-composite-gt350r-spoiler-wing-in-great-shape-the-clear-coat-s": "Bumpers & Aero",
  "c7-corvette-carbon-creations-diffuser": "Bumpers & Aero",
  "c7-corvette-carbon-fiber-stage-2-aero-lip": "Bumpers & Aero",
  "c7-z06-complete-rear-bumper-with-camera-harness-lights": "Bumpers & Aero",
  "corvette-apr-carbon-fiber-chin-spoiler-2005-2013": "Bumpers & Aero",
  "oem-take-off-2024-2026-ford-mustang-dark-horse-front-bumper-cover-ox-w": "Bumpers & Aero",
  "roush-spoiler-with-zl1-add-ons-roush-wicker-bill-for-2015-2021-ford-mu": "Bumpers & Aero",
  "shelby-gt350-front-bumper": "Bumpers & Aero",

  // ── Interior (door trim, not exterior) ──
  "2005-2009-ford-mustang-driver-front-door-panel-tan-with-door-speaker": "Interior",
  "2024-2026-ford-mustang-gt-lh-rh-black-brown-leather-insert-door-panels": "Interior",
};

async function main() {
  console.log(`\n=== Split Body & Exterior (${APPLY ? "APPLY" : "DRY RUN"}) ===\n`);

  const body = await db.partCategory.findUnique({ where: { name: "Body & Exterior" } });
  if (!body) {
    console.log("No 'Body & Exterior' category found — already split? Nothing to do.");
    return;
  }

  // 1) Ensure the four new categories exist, resolve their ids.
  const nameToId = new Map<string, string>();
  const interior = await db.partCategory.findUnique({ where: { name: "Interior" } });
  if (interior) nameToId.set("Interior", interior.id);

  for (const c of NEW_CATEGORIES) {
    const slug = slugify(c.name);
    if (APPLY) {
      const row = await db.partCategory.upsert({
        where: { slug },
        update: { name: c.name, description: c.description, metaTitle: c.metaTitle, metaDescription: c.metaDescription },
        create: { name: c.name, slug, description: c.description, metaTitle: c.metaTitle, metaDescription: c.metaDescription },
      });
      nameToId.set(c.name, row.id);
    }
    console.log(`category  ${c.name}  (/${slug})`);
  }

  // 2) Validate the assignment map against what is actually in Body & Exterior.
  const inBody = await db.part.findMany({
    where: { active: true, categoryId: body.id },
    select: { slug: true, name: true },
  });
  const bodySlugs = new Set(inBody.map((p) => p.slug));
  const assignSlugs = Object.keys(ASSIGN);

  const missing = assignSlugs.filter((s) => !bodySlugs.has(s));
  const unmapped = inBody.filter((p) => !ASSIGN[p.slug]);
  if (missing.length) {
    console.log(`\n⚠ ${missing.length} mapped slug(s) not in Body & Exterior:`);
    missing.forEach((s) => console.log(`   - ${s}`));
  }
  if (unmapped.length) {
    console.log(`\n⚠ ${unmapped.length} Body & Exterior part(s) have no mapping (would be left behind):`);
    unmapped.forEach((p) => console.log(`   - ${p.slug}  (${p.name})`));
  }

  // Tally
  const tally: Record<string, number> = {};
  for (const s of assignSlugs) if (bodySlugs.has(s)) tally[ASSIGN[s]] = (tally[ASSIGN[s]] ?? 0) + 1;
  console.log("\nPlanned moves:");
  for (const [cat, n] of Object.entries(tally)) console.log(`   ${cat.padEnd(24)} ${n}`);

  if (!APPLY) {
    console.log(`\nDry run only — ${assignSlugs.filter((s) => bodySlugs.has(s)).length} parts would move. Re-run with --apply.`);
    return;
  }

  if (unmapped.length) {
    console.log("\n✖ Refusing to apply: some Body & Exterior parts are unmapped (would orphan into a deleted category).");
    return;
  }

  // 3) Reassign.
  let moved = 0;
  for (const [slug, catName] of Object.entries(ASSIGN)) {
    if (!bodySlugs.has(slug)) continue;
    const catId = nameToId.get(catName);
    if (!catId) {
      console.log(`   ! no id for category "${catName}" — skipping ${slug}`);
      continue;
    }
    await db.part.update({ where: { slug }, data: { categoryId: catId } });
    moved++;
  }

  // 4) Delete the now-empty Body & Exterior category.
  const remaining = await db.part.count({ where: { categoryId: body.id } });
  if (remaining === 0) {
    await db.partCategory.delete({ where: { id: body.id } });
    console.log(`\n✓ ${moved} parts moved. 'Body & Exterior' category deleted (empty).`);
  } else {
    console.log(`\n✓ ${moved} parts moved, but 'Body & Exterior' still has ${remaining} part(s) — NOT deleted.`);
  }
}

main().finally(() => process.exit(0));
