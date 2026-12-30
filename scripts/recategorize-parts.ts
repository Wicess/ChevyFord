/**
 * Re-categorize miscategorized parts so shoppers find them where they expect.
 *
 *   pnpm tsx --env-file=.env.local scripts/recategorize-parts.ts          # dry run
 *   pnpm tsx --env-file=.env.local scripts/recategorize-parts.ts --apply  # write
 *
 * Each entry below was decided by reading the individual listing (title +
 * description + researched summary), not the title alone. Taxonomy rules used:
 *   Body & Exterior  hoods, fenders, quarter panels, bumpers, spoilers/wings,
 *                    splitters/chins/lips, diffusers, ground effects, roof panels
 *                    (targa tops, T-tops, hardtops), fender vents, B-pillars, glass
 *   Interior         seats, consoles, dash, door panels, steering wheels, gauge/
 *                    instrument clusters, climate controls, floor mats, visors
 *   Brakes           calipers, rotors, pads, lines, brake kits, ABS, brake ducts
 *   Suspension & Steering  control arms, springs, shocks/struts, sway bars,
 *                    spindles, steering columns, handling packs, IRS subframes
 *   Transmission & Drivetrain  transmissions, shifters, differentials, tunnel plates
 *   Exhaust          headers, mid-pipes, cat/axle-backs, mufflers, side pipes, exhaust valves
 *   Engine           engines/long & short blocks, cranks, OEM intake manifolds,
 *                    fuel injectors/tanks, distributors (engine/fuel internals)
 *   Cooling          radiators, fans, intercoolers / ice tanks
 *   Electrical       headlights, taillights, lenses, wiring harnesses
 *   Wheels & Tires   wheels, rims, tires, lug nuts
 *   Performance      superchargers, turbos, ProCharger kits, cold-air intakes,
 *                    aftermarket intake manifolds, pulleys
 *   Accessories      emblems/badges, number plates, misc/unidentified trim
 */
import { db } from "@/lib/db";

// slug → correct category name (must match PartCategory.name exactly)
const MOVES: Record<string, string> = {
  // superchargers / turbos / power adders / intakes → Performance
  "03-04-terminator-cobra-2-3l-vmp-tvs": "Performance",
  "c6-corvette-corsa-cf-cai": "Performance",
  "c7-corsa-carbon-fiber-cai": "Performance",
  "mustang-cold-air-intake-corsa-brand": "Performance",
  "corvette-a-a-supercharger-full-kit-obo": "Performance",
  "new-s488-good-for-1500-hp-can-come-with-1-32-or-1-58-turbine-housing": "Performance",
  "procharger-crank-driven-kit-no-blower-included": "Performance",
  "steeda-underdrive-pulley-for-2005-2010-s197": "Performance",

  // engines / engine & fuel internals → Engine
  "2003-04-ford-mustang-svt-cobra-shortblock": "Engine",
  "2015-ford-mustang-5-0-coyote-engine-with-6-speed-manual-trans-and-vort": "Engine",
  "54k-mile-2016-ford-mustang-5-0-coyote-engine-with-6-speed-manual-trans": "Engine",
  "2014-mustang-roush-5-0-supercharged-drivetrain-ready-to-go-only-missin": "Engine",
  "2003-2004-ford-mustang-svt-cobra-fuel-tank-and-double-fuel-pump-hat": "Engine",
  "have-3-sets-of-oem-bosch-95lb-injectors-ev6-these-will-work-with-lsa-9": "Engine",
  "ls2-intake-manifold-throttle-body": "Engine",
  "c3-distributor-cover-with-chrome-cover": "Engine",

  // hoods / fenders / bumpers / roofs / body panels / aero → Body & Exterior
  "10-14-mustang-convertible-top-complete-with-cylinders-lines-and-pump-s": "Body & Exterior",
  "c5-corvette-front-lip": "Body & Exterior",
  "2005-2013-chevy-corvette-c6-whipple-supercharger-fiberglass-hood-orang": "Body & Exterior",
  "carbon-fiber-roof-c6-corvette-z06-zr1-brand-new": "Body & Exterior",
  "2014-c7-stingray-z51-part-out-price-dropped": "Body & Exterior",
  "c7-corvette-targa-top-roof-laguna-blue-2014-2019-oem-excellent-conditi": "Body & Exterior",
  "selling-this-great-condition-corvette-c7-z51-hood-still-has-everything": "Body & Exterior",
  "2017-c7-still-in-perfect-shape": "Body & Exterior",
  "oem-2019-corvette-zr1-rear-fenders-with-carbon-brake-vent-for-sale": "Body & Exterior",
  "oem-take-off-2024-2026-ford-mustang-dark-horse-gt-hood-oxford-white": "Body & Exterior",
  "87-90-mustang-gt-full-ground-effects-set-good-black-paint-ford-oem-see": "Body & Exterior",
  "90-96-corvette-c4-convertible-hardtop-available-for-sale": "Body & Exterior",
  "c3-corvette-t-top": "Body & Exterior",
  "c6-corvette-oem-poly-transparent-top": "Body & Exterior",
  "c7-z06-complete-rear-bumper-with-camera-harness-lights": "Body & Exterior",
  "for-sale-2018-2023-ford-mustang-ram-air-double-sided-carbon-fiber-hood": "Body & Exterior",
  "i-have-a-gt500-style-hood-for-sale-for-a-2015-2017-mustang-hood-is-pai": "Body & Exterior",
  "mustang-bonnet-s550-2015-2017": "Body & Exterior",
  "corvette-c8-pillar-b-carbon-100-perfect": "Body & Exterior",

  // seats / clusters / cabin trim / visors → Interior
  "1999-2004-oem-ford-mustang-convertible-driver-and-passenger-sun-visors": "Interior",
  "2018-2023-ford-mustang-gt-digital-cluster": "Interior",
  "c4-corvette-90-96-gauge-cluster": "Interior",

  // steering columns / spindles / handling packs / IRS → Suspension & Steering
  "2003-04-ford-mustang-svt-cobra-irs-drop-out": "Suspension & Steering",
  "81-corvette-tilt-telescopic-steering-column-everything-works-and-its-n": "Suspension & Steering",
  "96-04-ford-mustang-sn95-front-spindle-foxbody-swap-5x4-5-pair-new-whee": "Suspension & Steering",
  "mach-1-handling-pack-extra-front": "Suspension & Steering",
  "complete-steering-column-with-steering-wheel-for-a-corvette-c3-in-very": "Suspension & Steering",

  // shifters / tunnel plate → Transmission & Drivetrain
  "for-sale-from-vettepros-1997-2004-c5-corvette-hurst-billet-plus-short-": "Transmission & Drivetrain",
  "for-sale-from-vettepros-1997-2004-c5-corvette-ceramic-coated-tunnel-pl": "Transmission & Drivetrain",

  // exhaust: side pipes / exhaust flap valve → Exhaust
  "side-pipes-for-sale-came-off-1981-corvette": "Exhaust",
  "capristo-flap-system-for": "Exhaust",

  // cooling: intercooler ice tank → Cooling
  "vmp-underhood-icetank-15-17-mustang-gt": "Cooling",

  // lighting lenses → Electrical
  "nos-ford-oem-mustang-1983-84-lx-gt-rear-tail-stop-lights-lenses-rt-lt-": "Electrical",

  // wheels / tires / lug sets → Wheels & Tires
  "19x9-5-22-front-and-19x11-15-rear": "Wheels & Tires",
  "corvette-parts-sales-worldwide": "Wheels & Tires",
  "for-sale-original-c7-z06-oem-chrome-wheels": "Wheels & Tires",
  "take-off-from-16-z06-black-lug-nuts-included-have-shipping-boxes-ready": "Wheels & Tires",
};

async function main() {
  const apply = process.argv.includes("--apply");
  const cats = await db.partCategory.findMany({ select: { id: true, name: true } });
  const idByName = new Map(cats.map((c) => [c.name, c.id]));
  const nameById = new Map(cats.map((c) => [c.id, c.name]));

  // validate target category names up front
  for (const target of new Set(Object.values(MOVES))) {
    if (!idByName.has(target)) throw new Error(`Unknown category name: "${target}"`);
  }

  let changed = 0;
  let missing = 0;
  let already = 0;
  const tally: Record<string, number> = {};
  for (const [slug, target] of Object.entries(MOVES)) {
    const part = await db.part.findUnique({ where: { slug }, select: { id: true, name: true, categoryId: true } });
    if (!part) {
      missing++;
      console.log(`!! NOT FOUND  ${slug}`);
      continue;
    }
    const from = part.categoryId ? nameById.get(part.categoryId) ?? "?" : "(none)";
    if (from === target) {
      already++;
      continue;
    }
    console.log(`${from.padEnd(24)} → ${target.padEnd(24)}  ${part.name.slice(0, 54)}`);
    tally[`${from} → ${target}`] = (tally[`${from} → ${target}`] ?? 0) + 1;
    if (apply) {
      await db.part.update({ where: { id: part.id }, data: { categoryId: idByName.get(target)! } });
    }
    changed++;
  }

  console.log(`\n--- summary ---`);
  for (const [k, v] of Object.entries(tally).sort((a, b) => b[1] - a[1])) console.log(`  ${v}×  ${k}`);
  console.log(`\n${changed} ${apply ? "moved" : "to move"}, ${already} already correct, ${missing} not found.`);
  if (!apply) console.log(`Dry run — re-run with --apply to write.`);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
