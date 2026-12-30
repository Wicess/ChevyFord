/**
 * Clean up marketplace-copy product titles ("For sale from…", "Selling…",
 * "I have a… DM me", "Tested and Guaranteed!…") into clear, descriptive,
 * SEO-friendly names so shoppers and search engines can tell what each part is.
 *
 *   pnpm tsx --env-file=.env.local scripts/clean-part-titles.ts          # dry run
 *   pnpm tsx --env-file=.env.local scripts/clean-part-titles.ts --apply  # write
 *
 * Every new title was written from that listing's OWN description — no specs or
 * fitment invented. Slugs/URLs are left unchanged; only the display name (which
 * drives the H1 + SEO title) is rewritten. Condition/OEM claims are only kept
 * where the description supports them.
 *
 * NOTE: `tested-and-guaranteed-…` never names the actual component anywhere in
 * its copy (only "came off a 1974 C3"), so it gets an honest generic title and
 * is flagged below for a human to identify from the photos.
 */
import { db } from "@/lib/db";

const APPLY = process.argv.includes("--apply");

const TITLES: Record<string, string> = {
  "for-sale-asking-up-for-sale-is-a-set-of-morimoto-c7-style-led-headligh":
    "2005–2013 Chevrolet Corvette C6 Morimoto C7-Style LED Headlights",
  "2003-50th-anniversary-corvette-hood-for-sale":
    "2003 Chevrolet Corvette C5 50th Anniversary Hood",
  "2014-c7-stingray-z51-part-out-price-dropped":
    "2014 Chevrolet Corvette C7 Stingray Z51 Part-Out — Torch Red (Body Panels)",
  "90-96-corvette-c4-convertible-hardtop-available-for-sale":
    "1990–1996 Chevrolet Corvette C4 Convertible Removable Hardtop",
  "anderson-composite-gt350r-spoiler-wing-in-great-shape-the-clear-coat-s":
    "Ford Mustang Shelby GT350R Anderson Composites Rear Spoiler/Wing",
  "brand-new-in-box-c6-zr1-carbon-intake-for-sale":
    "Chevrolet Corvette C6 ZR1 K&N Carbon Fiber Intake — New (In Box)",
  "c6-z06-seats-two-tone-electric-driver-heated-airbags-mint-condition":
    "2005–2013 Chevrolet Corvette C6 Z06 Seats — Two-Tone, Heated, Power Driver",
  "c7-corvette-headlights-works-perfect-perfect-condition-no-hazing-or-sc":
    "2014–2019 Chevrolet Corvette C7 Headlights",
  "c8-corvette-carbon-fiber-center-console-lid-cover-for-sale-fits-all-20":
    "2020–2024 Chevrolet Corvette C8 Carbon Fiber Center Console Lid Cover",
  "corvette-parts-sales-worldwide":
    "Chevrolet Corvette C5 Z06 Tires — New Pair (OEM Size)",
  "for-sale-c6-carbon-fiber-hood":
    "2005–2013 Chevrolet Corvette C6 Carbon Creations Carbon Fiber Hood",
  "for-sale-original-c7-z06-oem-chrome-wheels":
    "2014–2019 Chevrolet Corvette C7 Z06 OEM Chrome Wheels",
  "for-sale-from-corvette-auto-car-part-for-sale-brand-new-nos-1997-2004-":
    "1997–2004 Chevrolet Corvette C5 Borla Challenge Mufflers — New (NOS)",
  "for-sale-2018-2023-ford-mustang-ram-air-double-sided-carbon-fiber-hood":
    "2018–2023 Ford Mustang Ram-Air Double-Sided Carbon Fiber Hood",
  "for-sale-from-corvette-auto-car-part-for-sale-savini-forged-sv29-wheel":
    "Savini Forged SV29 Staggered Wheel Set — 19×10 Front, 20×12 Rear",
  "for-sale-from-vettepros-1997-2004-c5-corvette-hurst-billet-plus-short-":
    "1997–2004 Chevrolet Corvette C5 Hurst Billet Plus Short Shifter",
  "for-sale-from-vettepros-1997-2004-c5-corvette-ceramic-coated-tunnel-pl":
    "1997–2004 Chevrolet Corvette C5 Elite Engineering Ceramic-Coated Tunnel Plate",
  "for-sale-from-2010-2013-c6-corvette-grand-sport-chrome-wheels-these-ar":
    "2010–2013 Chevrolet Corvette C6 Grand Sport Chrome Wheels (OEM GM Speedline)",
  "for-sale-is-a-takeoff-set-of-4-oem-2023-19-20-chevrolet-corvette-c8-fa":
    "2020–2024 Chevrolet Corvette C8 Stingray/Z51 OEM Forged Wheels — Midnight Gray (Q9A)",
  "got-a-set-of-oem-c8-rims-for-sale-asking":
    "2020–2024 Chevrolet Corvette C8 OEM Wheels (Set of 4)",
  "i-have-a-gt500-style-hood-for-sale-for-a-2015-2017-mustang-hood-is-pai":
    "2015–2017 Ford Mustang GT500-Style Hood — Shadow Black",
  "mach-1-handling-pack-extra-front":
    "2018+ Ford Mustang Mach 1 Handling Pack (Direct Bolt-On)",
  "mint-1984-1985-chevrolet-c4-corvette-targa-top-gm-top-removable-glass":
    "1984–1985 Chevrolet Corvette C4 Removable Glass Targa Top (OEM GM)",
  "selling-corsa-part-number-14164blk":
    "Corsa 14164BLK Exhaust — Quad 4-Inch Black Tips",
  "selling-c7-grand-sport-cup-wheels":
    "2014–2019 Chevrolet Corvette C7 Grand Sport Cup Wheels (OEM Silver)",
  "shelby-gt350-rear-differential-for-sale":
    "Ford Mustang Shelby GT350 Rear Differential — 3.73 Torsen T2",
  "side-pipes-for-sale-came-off-1981-corvette":
    "1981 Chevrolet Corvette C3 Side Pipes",
  "tested-and-guaranteed-please-check-the-pictures-for-details-fast-free-":
    "1974 Chevrolet Corvette C3 Part — Tested & Guaranteed",
};

async function main() {
  console.log(`\n=== Clean part titles (${APPLY ? "APPLY" : "DRY RUN"}) ===\n`);
  let changed = 0,
    missing = 0;
  for (const [slug, title] of Object.entries(TITLES)) {
    const p = await db.part.findUnique({ where: { slug }, select: { name: true } });
    if (!p) {
      console.log(`  ! not found: ${slug}`);
      missing++;
      continue;
    }
    if (p.name === title) continue;
    console.log(`• ${p.name}\n    → ${title}\n`);
    if (APPLY) await db.part.update({ where: { slug }, data: { name: title } });
    changed++;
  }
  console.log(`${APPLY ? "Updated" : "Would update"} ${changed} titles` + (missing ? `, ${missing} not found` : ""));
}

main().finally(() => process.exit(0));
