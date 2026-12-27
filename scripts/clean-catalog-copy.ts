/**
 * One-off: clean raw imported product titles into professional, keyword-first
 * names (year · make · model · generation · part · qualifier). Uses only facts
 * already present in each record — never invents fitment or part types. Slugs are
 * left untouched (URL stability). Originals are preserved in git history + the
 * catalog dump; this script also prints every old→new change.
 *
 * Run: pnpm tsx --env-file=.env.local -r tsconfig-paths/register scripts/clean-catalog-copy.ts
 * Add --apply to write; without it, this is a dry run.
 */
import { db } from "@/lib/db";

const APPLY = process.argv.includes("--apply");

// slug → clean, keyword-first title. Only confident rewrites from present facts.
const NAMES: Record<string, string> = {
  "chevrolet-corvette-c6-steering-wheel-paddle-shift-leather-controls-oem":
    "2006–2013 Chevrolet Corvette C6 Steering Wheel — Paddle Shift, Leather (OEM)",
  "chevrolet-corvette-c6-climate-control-heat-a-c-unit-oem-2005-2013":
    "2005–2013 Chevrolet Corvette C6 Climate Control Heater & A/C Unit (OEM)",
  "chevrolet-corvette-c6-z06-info-trip-reset-switch-buttons-dash-right-20":
    "2005–2013 Chevrolet Corvette C6 Z06 Dash Info & Trip Reset Switches — Right (OEM)",
  "oem-2005-2013-corvette-c6-z06-rear-brake-cooling-duct-left":
    "2005–2013 Chevrolet Corvette C6 Z06 Rear Brake Cooling Duct — Left (OEM)",
  "oem-2005-2013-chevy-corvette-c6-z06-door-wiring-wire-harness-right-pas":
    "2005–2013 Chevrolet Corvette C6 Z06 Door Wiring Harness — Right/Passenger (OEM)",
  "2014-2019-chevrolet-corvette-c7-carbon-fiber-targa-top-roof-panel":
    "2014–2019 Chevrolet Corvette C7 Carbon Fiber Targa Top Roof Panel",
  "2015-2023-ford-mustang-s550-set-steeda-suspension-strut-spring-shock-r":
    "2015–2023 Ford Mustang S550 Steeda Suspension Kit — Struts, Springs & Shocks",
  "1969-ford-mustang-mercury-cougar-deluxe-woodgrain-center-console-autom":
    "1969 Ford Mustang / Mercury Cougar Deluxe Woodgrain Center Console — Automatic",
  "87-95-ford-mustang-5-0-302-edelbrock-rpm-2-upper-amazing-cond":
    "1987–1995 Ford Mustang 5.0 (302) Edelbrock Performer RPM II Upper Intake Manifold",
  "1968-ford-mustang-4-speed-shifter-with-handle-and-linkage":
    "1968 Ford Mustang 4-Speed Shifter with Handle & Linkage",
  "oem-original-factory-1971-ford-mustang-steering-wheel-pony-2-spoke-bla":
    "1971 Ford Mustang Steering Wheel — Pony 2-Spoke, Black (OEM)",
  "oem-take-off-2024-2026-ford-mustang-dark-horse-gt-hood-oxford-white":
    "2024–2026 Ford Mustang Dark Horse / GT Hood — Oxford White (OEM Take-Off)",
  "1996-2004-ford-mustang-cobra-svt-4-6l-8-bolt-crank-kellog-32v-4v-forge":
    "1996–2004 Ford Mustang Cobra SVT 4.6L 32V Forged Crankshaft — Kellogg, 8-Bolt",
  "selling-this-great-condition-corvette-c7-z51-hood-still-has-everything":
    "2014–2019 Chevrolet Corvette C7 Z51 Hood — Complete with Latches & Vents",
  "excellent-condition-c7-corvette-wide-z06-body-fenders-2014-2019-oem-gr":
    "2014–2019 Chevrolet Corvette C7 Z06 Widebody Fenders (OEM)",
  "c7-z06-carbon-flash-fender-vent":
    "2014–2019 Chevrolet Corvette C7 Z06 Fender Vent — Carbon Flash",
  "2019-corvette-c7-z06-competition-seats-w-carbon-fiber-inserts":
    "2014–2019 Chevrolet Corvette C7 Z06 Competition Seats — Carbon Fiber Inserts",
  "2017-competition-seats-from-z06-corvette-is-a-3lz-so-these-seats-are-w":
    "2017 Chevrolet Corvette C7 Z06 3LZ Competition Seats — Heated & Cooled",
  "brand-new-2018-c7-black-leather-competition-seats":
    "Chevrolet Corvette C7 Competition Seats — Black Leather (2018+)",
  "in-good-condition-leather-seats-in-black-for-a-c7-z06-corvette":
    "2014–2019 Chevrolet Corvette C7 Z06 Leather Seats — Black",
  "2014-2019-corvette-z06-c7-rear-bumper":
    "2014–2019 Chevrolet Corvette C7 Z06 Rear Bumper",
  "c7-corvette-removable-roof-panel-targa-top-visible-carbon-fiber-oem-gm":
    "2014–2019 Chevrolet Corvette C7 Targa Top Roof Panel — Visible Carbon Fiber, White (OEM)",
  "a-pair-of-14-17-competition-seats-black-leather-with-suede-inserts-hea":
    "2014–2017 Corvette C7 Competition Seats — Black Leather, Suede Inserts (Heated/Vented)",
  "carbon-fiber-roof-c6-corvette-z06-zr1-brand-new":
    "2006–2013 Chevrolet Corvette C6 Z06 / ZR1 Carbon Fiber Roof Panel",
  "2015-2023-ford-mustang-gt-performance-pack-set-wheels-black-19-read-29":
    "2015–2023 Ford Mustang GT Performance Pack Wheel Set — Black, 19″",
  "ford-mustang-capri-t-5-manual-transmission-5-speed-wc-13-52-169-1985-1":
    "1985–1991 Ford Mustang / Capri T-5 Manual Transmission — 5-Speed World Class",
  "1965-1966-ford-mustang-shelby-upper-control-arms-oem-restored":
    "1965–1966 Ford Mustang / Shelby Upper Control Arms (OEM, Restored)",
  "2015-2023-ford-mustang-gt-brake-caliper-set-oem-ud60":
    "2015–2023 Ford Mustang GT Brake Caliper Set (OEM)",
  "2021-2022-2023-chevrolet-corvette-front-bumper-oem":
    "2021–2023 Chevrolet Corvette C8 Front Bumper (OEM)",
  "06-13-corvette-c6-z06-quarter-panel-set-conversion-widebody":
    "2005–2013 Chevrolet Corvette C6 Z06 Widebody Quarter Panel Conversion Set",
  "c5-corvette-front-lip":
    "1997–2004 Chevrolet Corvette C5 Front Lip Spoiler — Carbon Fiber",
  "c8-seats-like-new-car-had-700-miles-on-it-heat-and-ac-as-well":
    "2020+ Chevrolet Corvette C8 Seats — Heated & Cooled",
  "1999-chevrolet-corvette-hood":
    "1999 Chevrolet Corvette C5 Hood",
  "2014-2019-corvette-steering-wheelwheel":
    "2014–2019 Chevrolet Corvette C7 Steering Wheel — with Airbag & Column",
  "for-sale-1997-2000-c5-corvette-texas-speed-performance-headers-and-mid":
    "1997–2000 Chevrolet Corvette C5 Texas Speed & Performance Headers & Mid-Pipe",
  "2016-corvette-c7-z06-brembo-brakes-calipers-rotors-pads-and-lines-ever":
    "2014–2019 Chevrolet Corvette C7 Z06 Brembo Brake Kit — Calipers, Rotors, Pads & Lines",
  "factory-catback-exhaust-system-taken-from-a-2017-corvette-z06-basicall":
    "2017 Chevrolet Corvette C7 Z06 Factory Cat-Back Exhaust System",
  "corvette-c7-z06-brake":
    "2014–2019 Chevrolet Corvette C7 Z06 Brake Calipers & Pistons (OEM)",
  "oem-transparent-roof-flawless":
    "2014–2019 Chevrolet Corvette C7 Transparent Targa Top Roof (OEM)",
  "c7-corvette-targa-top-roof-laguna-blue-2014-2019-oem-excellent-conditi":
    "2014–2019 Chevrolet Corvette C7 Targa Top Roof — Laguna Blue (OEM)",
  "oem-c7-corvette-2014-2019-transparent-targa-top":
    "2014–2019 Chevrolet Corvette C7 Transparent Targa Top (OEM)",
  "c7-corvette-targa-top-roof-white-2014-2019-oem-excellent-condition":
    "2014–2019 Chevrolet Corvette C7 Targa Top Roof — White (OEM)",
  "2014-2019-chevrolet-corvette-c7-z06-oem-black-targa-top-roof-panel-ass":
    "2014–2019 Chevrolet Corvette C7 Z06 Targa Top Roof Panel — Black (OEM)",
  "2014-2015-2016-2017-2018-2019-c7-corvette-clear-glass-transparent-roof":
    "2014–2019 Chevrolet Corvette C7 Clear Glass Transparent Targa Top Roof",
  "corvette-c7-fenders-in-very-good-condition-with-no-scratches-no-dents-":
    "2014–2019 Chevrolet Corvette C7 Widebody Fenders",
  "c6-z06-true-carbon-fiber-front-passenger-fender":
    "2005–2013 Chevrolet Corvette C6 Z06 Carbon Fiber Front Fender — Passenger",
  "2024-2025-ford-mustang-mach-e-right-passenger-led-headlight-oem-rj8b13":
    "2024–2025 Ford Mustang Mach-E LED Headlight — Right/Passenger (OEM)",
  "19-20-fr29-chrome-wheels-for-c6-c7-chevrolet-corvette-zo6-grand-sport-":
    "Chevrolet Corvette C6 / C7 Z06 & Grand Sport FR29 Chrome Wheels — 19″/20″",
  "corvette-used-but-like-brand-new-corsa-exhaust-system-14766blk-xtreme-":
    "2014–2019 Chevrolet Corvette C7 Corsa Xtreme Cat-Back Exhaust — Black Tips (14766BLK)",
  "c7-z06-stage-3-carbon-flash-rear-spoiler-with-winglets-and-clear-exten":
    "2014–2019 Chevrolet Corvette C7 Z06 Stage 3 Rear Spoiler — Carbon Flash, Winglets & Clear Extension",
  "c7-corvette-oem-red-seats":
    "2014–2019 Chevrolet Corvette C7 Seats — Red (OEM)",
  "20-19-original-corvette-c7-z51-black-factory-oem-wheels-rims-stock-sti":
    "2014–2017 Chevrolet Corvette C7 Z51 Stingray Wheels — Black, 19″/20″ (OEM)",
  "2017-c7-corvette-grand-sport-carbon-fiber-afe-power-cold-air-intake":
    "2014–2019 Chevrolet Corvette C7 Grand Sport aFe Power Cold Air Intake — Carbon Fiber",
  "gm-2020-2024-corvette-wheel-michelin-all-season-4-zp-tire-package":
    "2020–2024 Chevrolet Corvette C8 Wheel & Michelin All-Season 4 ZP Tire Package (GM)",
  "oem-2019-corvette-zr1-rear-fenders-with-carbon-brake-vent-for-sale":
    "2019 Chevrolet Corvette C7 ZR1 Rear Fenders — Carbon Brake Vent (OEM)",
  "c7-corvette-stingray-taillights-with-bezels":
    "2014–2019 Chevrolet Corvette C7 Stingray Taillights — with Bezels",
  "oem-c8-corvette-targa-top-roof":
    "2020+ Chevrolet Corvette C8 Targa Top Roof Panel (OEM)",
  "i-have-in-good-shap-front-and-rear-floor-mates-for-a-c4":
    "1984–1996 Chevrolet Corvette C4 Floor Mats — Front & Rear",
  // Conservative cleanups (part type genuinely ambiguous in source — flagged for review):
  "14-19-chevrolet-corvette-c7-z06": "2014–2019 Chevrolet Corvette C7 Z06",
  "2017-c7-still-in-perfect-shape": "2017 Chevrolet Corvette C7",
  "brand-new-never-used-or-mounted-aristo-sport-14-3pc-wheels":
    "Aristo Sport 14 Wheels — 3-Piece (Set of 4)",
  "1-oem-taillights-w": "2020+ Chevrolet Corvette C8 Taillights — with Cover Bezels (OEM)",
  "2014-2019-chevy-corvette-z06-oem-front": "2014–2019 Chevrolet Corvette C7 Z06 Front Bumper (OEM)",
  "c7-251-corvette-wheels-19-20-gold":
    "2014–2019 Chevrolet Corvette C7 Wheels — Gold, 19″/20″",
};

// Real product manufacturer brands (schema/Merchant Center brand field), only
// where the maker is explicitly named in the source — never our store name.
const BRANDS: Record<string, string> = {
  "2015-2023-ford-mustang-s550-set-steeda-suspension-strut-spring-shock-r": "Steeda",
  "87-95-ford-mustang-5-0-302-edelbrock-rpm-2-upper-amazing-cond": "Edelbrock",
  "corvette-used-but-like-brand-new-corsa-exhaust-system-14766blk-xtreme-": "Corsa",
  "2017-c7-corvette-grand-sport-carbon-fiber-afe-power-cold-air-intake": "aFe Power",
  "2016-corvette-c7-z06-brembo-brakes-calipers-rotors-pads-and-lines-ever": "Brembo",
  "brand-new-never-used-or-mounted-aristo-sport-14-3pc-wheels": "Aristo Sport",
  "for-sale-1997-2000-c5-corvette-texas-speed-performance-headers-and-mid": "Texas Speed & Performance",
};

// Titles the owner should double-check (ambiguous/incomplete source listings).
const REVIEW = new Set([
  "14-19-chevrolet-corvette-c7-z06", // no part type in the source listing
  "2017-c7-still-in-perfect-shape", // no part type in the source listing
  "brand-new-never-used-or-mounted-aristo-sport-14-3pc-wheels", // no fitment rows
  "a-pair-of-14-17-competition-seats-black-leather-with-suede-inserts-hea", // no fitment rows
  "1-oem-taillights-w", // source was a multi-item bundle
  "2014-2019-chevy-corvette-z06-oem-front", // "front" = assumed front bumper
  "c7-251-corvette-wheels-19-20-gold", // "251" dropped as ambiguous
  "brand-new-2018-c7-black-leather-competition-seats", // fitment rows say 2014–2017, title says 2018+
]);

(async () => {
  const parts = await db.part.findMany({ select: { slug: true, name: true } });
  const bySlug = new Map(parts.map((p) => [p.slug, p.name]));
  let changed = 0;
  const missing: string[] = [];

  for (const [slug, next] of Object.entries(NAMES)) {
    const current = bySlug.get(slug);
    if (current === undefined) {
      missing.push(slug);
      continue;
    }
    const brand = BRANDS[slug];
    if (current === next && !brand) continue;
    console.log(`\n• ${slug}\n   OLD: ${current}\n   NEW: ${next}${brand ? `\n   BRAND: ${brand}` : ""}${REVIEW.has(slug) ? "   ⚠ REVIEW" : ""}`);
    if (APPLY) await db.part.update({ where: { slug }, data: { name: next, ...(brand ? { brand } : {}) } });
    changed++;
  }

  console.log(`\n${APPLY ? "APPLIED" : "DRY RUN"} — ${changed} titles ${APPLY ? "updated" : "would change"}.`);
  if (missing.length) console.log(`\nSlugs not found (skipped): ${missing.join(", ")}`);
  console.log(`\nFlagged for owner review: ${[...REVIEW].length}`);
  process.exit(0);
})();
