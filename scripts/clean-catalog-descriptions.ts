/**
 * One-off: clean product short + long descriptions.
 *  - shortDescription: authored concise, factual one-liners (no price, no
 *    first-person, no marketplace noise). Facts only from existing data.
 *  - description: authored clean body. The raw imported descriptions are
 *    scraped eBay listing tables that contain VINs, auction UI fragments
 *    ("Time left", "1 sold") and attribute noise — unsafe to publish — so we
 *    replace them. BODY carries the real specs where the source genuinely had
 *    them (dimensions, bolt patterns, fitment, provenance); otherwise the body
 *    defaults to the short description. Nothing is invented.
 *  - NAME_FIX: two listings whose part type their description revealed.
 *
 * Price lives in the price field, never in copy (copy goes stale; titles/specs
 * don't). Run: pnpm tsx --env-file=.env.local -r tsconfig-paths/register \
 *   scripts/clean-catalog-descriptions.ts   (add --apply to write)
 */
import { db } from "@/lib/db";

const APPLY = process.argv.includes("--apply");

// Part type recovered from the description body (resolves two review flags).
const NAME_FIX: Record<string, string> = {
  "14-19-chevrolet-corvette-c7-z06":
    "2014–2019 Chevrolet Corvette C7 Z06 Front Bumper Cover (New OEM)",
  "2014-2019-chevy-corvette-z06-oem-front":
    "2014–2019 Chevrolet Corvette C7 Z06 Front Bumper Cover — Carbon Fiber Splitter (OEM)",
};

// Authored clean one-liners (no price). Facts only from name/description/fitment.
const SHORT: Record<string, string> = {
  "chevrolet-corvette-c6-steering-wheel-paddle-shift-leather-controls-oem":
    "Genuine OEM leather steering wheel with paddle-shift controls for the 2006–2013 C6 Corvette.",
  "chevrolet-corvette-c6-climate-control-heat-a-c-unit-oem-2005-2013":
    "OEM heater and A/C climate control unit for the 2005–2013 C6 Corvette.",
  "chevrolet-corvette-c6-z06-info-trip-reset-switch-buttons-dash-right-20":
    "OEM right-side dash info and trip-reset switch buttons for the 2005–2013 C6 Corvette Z06.",
  "oem-2005-2013-corvette-c6-z06-rear-brake-cooling-duct-left":
    "Genuine OEM left rear brake cooling duct for the 2005–2013 C6 Corvette Z06.",
  "oem-2005-2013-chevy-corvette-c6-z06-door-wiring-wire-harness-right-pas":
    "OEM passenger-side door wiring harness for the 2005–2013 C6 Corvette Z06.",
  "2014-2019-chevrolet-corvette-c7-carbon-fiber-targa-top-roof-panel":
    "Carbon-fiber Targa top roof panel for the 2014–2019 C7 Corvette.",
  "2015-2023-ford-mustang-s550-set-steeda-suspension-strut-spring-shock-r":
    "Steeda strut, spring and shock suspension set for the 2015–2023 S550 Mustang.",
  "1969-ford-mustang-mercury-cougar-deluxe-woodgrain-center-console-autom":
    "Deluxe woodgrain center console for the 1969 Mustang and Mercury Cougar (automatic).",
  "87-95-ford-mustang-5-0-302-edelbrock-rpm-2-upper-amazing-cond":
    "Edelbrock Performer RPM II upper intake manifold for the 1987–1995 Mustang 5.0 (302).",
  "1968-ford-mustang-4-speed-shifter-with-handle-and-linkage":
    "Factory 4-speed shifter with handle and linkage for the 1968 Mustang.",
  "oem-original-factory-1971-ford-mustang-steering-wheel-pony-2-spoke-bla":
    "Original factory black 2-spoke Pony steering wheel for the 1971 Mustang.",
  "oem-take-off-2024-2026-ford-mustang-dark-horse-gt-hood-oxford-white":
    "OEM take-off hood in Oxford White for the 2024–2026 Mustang Dark Horse and GT.",
  "1996-2004-ford-mustang-cobra-svt-4-6l-8-bolt-crank-kellog-32v-4v-forge":
    "Forged Kellogg 8-bolt crankshaft for the 1996–2004 Mustang Cobra SVT 4.6L 32V.",
  "selling-this-great-condition-corvette-c7-z51-hood-still-has-everything":
    "Complete C7 Corvette Z51 hood with latches, vents and underside pad, ready to install on 2014–2019 models.",
  "excellent-condition-c7-corvette-wide-z06-body-fenders-2014-2019-oem-gr":
    "OEM widebody front fender set from a clean-title 2019 C7 Z06, with no cracks, dents or damage.",
  "c7-z06-carbon-flash-fender-vent":
    "Carbon Flash fender vent for the 2014–2019 C7 Corvette Z06.",
  "2019-corvette-c7-z06-competition-seats-w-carbon-fiber-inserts":
    "C7 Z06 competition seats with carbon-fiber inserts, 6-way power, in black leather with gray stitching.",
  "2017-competition-seats-from-z06-corvette-is-a-3lz-so-these-seats-are-w":
    "2017 C7 Z06 3LZ competition seats wired for heating and cooling, airbags intact, removed around 4,500 miles.",
  "brand-new-2018-c7-black-leather-competition-seats":
    "Never-installed OEM C7 competition seats in black leather with a 2018+ harness (also works on 2014–2017).",
  "in-good-condition-leather-seats-in-black-for-a-c7-z06-corvette":
    "Black leather seats in good condition for the C7 Corvette Z06.",
  "2014-2019-corvette-z06-c7-rear-bumper":
    "Rear bumper for the 2014–2019 C7 Corvette Z06.",
  "c7-corvette-removable-roof-panel-targa-top-visible-carbon-fiber-oem-gm":
    "OEM GM removable Targa top roof panel in visible carbon fiber with white trim for the 2014–2019 C7 Corvette.",
  "a-pair-of-14-17-competition-seats-black-leather-with-suede-inserts-hea":
    "Pair of 2014–2017 C7 competition seats in black leather with suede inserts; heating, venting and lumbar, with new driver cushions and covers.",
  "carbon-fiber-roof-c6-corvette-z06-zr1-brand-new":
    "Brand-new Anderson Composites carbon-fiber roof panel for the 2006–2013 C6 Corvette Z06 and ZR1 coupe.",
  "2015-2023-ford-mustang-gt-performance-pack-set-wheels-black-19-read-29":
    "Performance Pack wheel set in black, 19-inch, for the 2015–2023 Mustang GT.",
  "ford-mustang-capri-t-5-manual-transmission-5-speed-wc-13-52-169-1985-1":
    "World Class T-5 five-speed manual transmission (WC 13-52-169) for the 1985–1991 Mustang and Capri.",
  "1965-1966-ford-mustang-shelby-upper-control-arms-oem-restored":
    "Remanufactured OEM upper control arms for the 1965–1966 Mustang and Shelby.",
  "2015-2023-ford-mustang-gt-brake-caliper-set-oem-ud60":
    "OEM brake caliper set for the 2015–2023 Mustang GT.",
  "14-19-chevrolet-corvette-c7-z06":
    "New OEM front bumper cover for the 2014–2019 C7 Corvette Z06.",
  "2021-2022-2023-chevrolet-corvette-front-bumper-oem":
    "OEM front bumper for the 2021–2023 C8 Corvette.",
  "06-13-corvette-c6-z06-quarter-panel-set-conversion-widebody":
    "Widebody quarter panel conversion set for the 2005–2013 C6 Corvette Z06.",
  "c5-corvette-front-lip":
    "Full carbon-fiber front lip spoiler for the C5 Corvette — light, durable, with a UV-resistant gloss finish.",
  "c8-seats-like-new-car-had-700-miles-on-it-heat-and-ac-as-well":
    "Like-new heated and cooled seats pulled at 700 miles, for the 2020+ C8 Corvette.",
  "1999-chevrolet-corvette-hood":
    "Factory hood for the 1999 C5 Corvette.",
  "brand-new-never-used-or-mounted-aristo-sport-14-3pc-wheels":
    "Brand-new, never-mounted Aristo Sport 3-piece wheels with polished copper outers and flat-black faces; built for Corvette (5×120).",
  "2014-2019-corvette-steering-wheelwheel":
    "C7 Corvette steering wheel with airbag and column in good condition, no damage, for 2014–2019 models.",
  "for-sale-1997-2000-c5-corvette-texas-speed-performance-headers-and-mid":
    "Texas Speed & Performance headers and mid-pipe for the 1997–2000 C5 Corvette, in top shape and ready to install.",
  "2017-c7-still-in-perfect-shape":
    "Like-new metallic-black C7 Corvette body panel with no chips, cracks or dings; fits 2014–2019.",
  "2016-corvette-c7-z06-brembo-brakes-calipers-rotors-pads-and-lines-ever":
    "Brembo brake set — calipers, rotors, pads and lines — for the C7 Corvette Z06, all in great working order.",
  "factory-catback-exhaust-system-taken-from-a-2017-corvette-z06-basicall":
    "Factory cat-back exhaust system from a 2017 C7 Corvette Z06, with under 1,000 miles on it.",
  "corvette-c7-z06-brake":
    "OEM C7 Corvette Z06 brake calipers and pistons.",
  "oem-transparent-roof-flawless":
    "Genuine OEM GM transparent Targa top for the C7 Corvette — flawless, with all hardware included.",
  "c7-corvette-targa-top-roof-laguna-blue-2014-2019-oem-excellent-conditi":
    "Near-mint OEM C7 Corvette Targa top roof in Laguna Blue, for 2014–2019 models.",
  "oem-c7-corvette-2014-2019-transparent-targa-top":
    "OEM transparent Targa top for the 2014–2019 C7 Corvette, in like-new condition.",
  "c7-corvette-targa-top-roof-white-2014-2019-oem-excellent-condition":
    "OEM C7 Corvette Targa top roof in white, in excellent condition, for 2014–2019 models.",
  "2014-2019-chevrolet-corvette-c7-z06-oem-black-targa-top-roof-panel-ass":
    "OEM black Targa top roof panel assembly for the 2014–2019 C7 Corvette Z06.",
  "2014-2015-2016-2017-2018-2019-c7-corvette-clear-glass-transparent-roof":
    "Clear glass transparent Targa top roof panel in perfect condition, fits the 2014–2019 C7 Corvette coupe.",
  "corvette-c7-fenders-in-very-good-condition-with-no-scratches-no-dents-":
    "Widebody C7 Corvette fenders in very good condition — no scratches or dents, wider than Stingray fenders.",
  "c6-z06-true-carbon-fiber-front-passenger-fender":
    "True carbon-fiber front passenger fender for the 2005–2013 C6 Corvette Z06.",
  "2024-2025-ford-mustang-mach-e-right-passenger-led-headlight-oem-rj8b13":
    "OEM right/passenger LED headlight (RJ8B13E014AD) for the 2024–2025 Ford Mustang Mach-E.",
  "19-20-fr29-chrome-wheels-for-c6-c7-chevrolet-corvette-zo6-grand-sport-":
    "Set of four new staggered 19″/20″ FR29 chrome wheels (no tires) for the C6 and C7 Corvette Z06 and Grand Sport.",
  "corvette-used-but-like-brand-new-corsa-exhaust-system-14766blk-xtreme-":
    "Corsa Xtreme cat-back exhaust (14766BLK) with 4.5″ black quad tips, under 3,000 miles; fits C7 Z06, ZR1 and manual Grand Sport.",
  "c7-z06-stage-3-carbon-flash-rear-spoiler-with-winglets-and-clear-exten":
    "Stage 3 Carbon Flash rear spoiler with winglets and clear extension for the C7 Corvette Z06.",
  "c7-corvette-oem-red-seats":
    "OEM red leather C7 Corvette seats in excellent condition, logo intact, with no cracks on the leather.",
  "20-19-original-corvette-c7-z51-black-factory-oem-wheels-rims-stock-sti":
    "Set of four original factory OEM C7 Corvette Z51 Stingray wheels in gloss black, 19″ front / 20″ rear (5×120).",
  "2017-c7-corvette-grand-sport-carbon-fiber-afe-power-cold-air-intake":
    "aFe Power carbon-fiber cold air intake for the C7 Corvette Grand Sport.",
  "1-oem-taillights-w":
    "OEM C8 Corvette taillights complete with cover bezels.",
  "2014-2019-chevy-corvette-z06-oem-front":
    "OEM C7 Corvette Z06 front bumper cover with grille emblem and carbon-fiber splitter, in great shape.",
  "gm-2020-2024-corvette-wheel-michelin-all-season-4-zp-tire-package":
    "GM Corvette wheel and Michelin All-Season 4 ZP tire package for the 2020–2024 C8 — ready to bolt on.",
  "oem-2019-corvette-zr1-rear-fenders-with-carbon-brake-vent-for-sale":
    "OEM 2019 C7 Corvette ZR1 rear fenders with carbon brake vents, clean and ready to install.",
  "c7-251-corvette-wheels-19-20-gold":
    "Gold C7 Corvette wheels, 19×8.5″ front and 20×10″ rear (5×120.65).",
  "c7-corvette-stingray-taillights-with-bezels":
    "C7 Corvette Stingray taillights with bezels.",
  "oem-c8-corvette-targa-top-roof":
    "OEM Targa top roof panel in red for the 2020–2026 C8 Corvette.",
  "i-have-in-good-shap-front-and-rear-floor-mates-for-a-c4":
    "Front and rear floor mats in good condition for the 1984–1996 C4 Corvette.",
};

// Authored clean bodies for the items whose source carried real specs. Others
// default to the short description. Facts only from the original data.
const BODY: Record<string, string> = {
  "selling-this-great-condition-corvette-c7-z51-hood-still-has-everything":
    "Complete C7 Corvette Z51 hood with latches, vents and the black Corvette-flags pad underneath — 100% ready to install. Compatible with the 2014–2019 C7 base and Z51.",
  "excellent-condition-c7-corvette-wide-z06-body-fenders-2014-2019-oem-gr":
    "OEM widebody front fender set pulled from a clean-title 2019 C7 Corvette Z06 in Sebring Orange. No cracks, dents or damage.",
  "2019-corvette-c7-z06-competition-seats-w-carbon-fiber-inserts":
    "C7 Z06 competition seats with carbon-fiber inserts. Six-way power on both the driver and passenger sides, finished in black leather with gray stitching. A bolt-in C5 / C6 / C7 seat swap.",
  "2017-competition-seats-from-z06-corvette-is-a-3lz-so-these-seats-are-w":
    "2017 C7 Corvette Z06 3LZ competition seats, wired for heating and cooling with the airbags intact. Never crashed, removed for race seats at around 4,500 miles and professionally cleaned. Bolt right in.",
  "brand-new-2018-c7-black-leather-competition-seats":
    "Never-installed OEM C7 competition seats in solid black leather with a 2018+ wiring harness. They also work on 2014–2017 models.",
  "a-pair-of-14-17-competition-seats-black-leather-with-suede-inserts-hea":
    "Pair of 2014–2017 C7 competition seats in black leather with suede inserts, with heating, venting and lumbar options. The driver seat has all-new cushions, covers and heat/cool components; the passenger seat was barely used.",
  "carbon-fiber-roof-c6-corvette-z06-zr1-brand-new":
    "Brand-new, never-installed Anderson Composites carbon-fiber roof panel for the 2006–2013 C6 Corvette Z06 and ZR1 coupe.",
  "c5-corvette-front-lip":
    "Full carbon-fiber front lip spoiler for the C5 Corvette. Infusion construction — light and durable — with a UV-resistant gloss finish that works with the factory radiator intake.",
  "2016-corvette-c7-z06-brembo-brakes-calipers-rotors-pads-and-lines-ever":
    "Used Brembo brake set for the C7 Corvette Z06 — calipers, rotors, pads and lines. Everything is in good working order, with the pads and rotors in great shape.",
  "factory-catback-exhaust-system-taken-from-a-2017-corvette-z06-basicall":
    "Factory cat-back exhaust system from a 2017 C7 Corvette Z06, with under 1,000 miles on it.",
  "oem-transparent-roof-flawless":
    "Genuine OEM GM transparent Targa top for the C7 Corvette. Flawless and almost unused, with all hardware included and in working order.",
  "c7-corvette-targa-top-roof-laguna-blue-2014-2019-oem-excellent-conditi":
    "Near-mint OEM C7 Corvette Targa top roof in Laguna Blue, only removed to switch to carbon. For 2014–2019 models.",
  "2014-2015-2016-2017-2018-2019-c7-corvette-clear-glass-transparent-roof":
    "Clear glass transparent Targa top roof panel in perfect condition for the 2014–2019 C7 Corvette coupe (Stingray).",
  "corvette-c7-fenders-in-very-good-condition-with-no-scratches-no-dents-":
    "Widebody C7 Corvette fenders in very good condition — no scratches or dents. These are wider than the Stingray fenders.",
  "19-20-fr29-chrome-wheels-for-c6-c7-chevrolet-corvette-zo6-grand-sport-":
    "Set of four new staggered F.R.29 chrome wheels (no tires) — two 19×10″ and two 20×12″ — for the C6 and C7 Corvette Z06 and Grand Sport.",
  "corvette-used-but-like-brand-new-corsa-exhaust-system-14766blk-xtreme-":
    "Corsa Xtreme cat-back exhaust system (14766BLK) with 2.75″ piping and 4.5″ black quad tips, Xtreme sound level. Under 3,000 miles. Fits the C7 Corvette Z06, ZR1 and the Grand Sport with manual transmission.",
  "c7-z06-stage-3-carbon-flash-rear-spoiler-with-winglets-and-clear-exten":
    "Stage 3 Carbon Flash rear spoiler with winglets and a clear extension for the C7 Corvette Z06. The clear extension has a few light scratches.",
  "c7-corvette-oem-red-seats":
    "OEM red leather seats for the C7 Corvette, in excellent condition with the logo intact on both seats and no cracks on the leather.",
  "20-19-original-corvette-c7-z51-black-factory-oem-wheels-rims-stock-sti":
    "Set of four original factory OEM C7 Corvette Z51 Stingray wheels in gloss black. Staggered 19″ front / 20″ rear, 8.5″ front and 10″ rear width, 5×120 bolt pattern, offsets 56 front / 79 rear.",
  "1-oem-taillights-w":
    "OEM C8 Corvette taillights complete with cover bezels.",
  "2014-2019-chevy-corvette-z06-oem-front":
    "OEM C7 Corvette Z06 front bumper cover with the grille emblem and a carbon-fiber splitter, in great shape.",
  "gm-2020-2024-corvette-wheel-michelin-all-season-4-zp-tire-package":
    "GM Corvette wheel and Michelin All-Season 4 ZP tire package for the 2020–2024 C8 Corvette. Ready to bolt on and go.",
  "oem-2019-corvette-zr1-rear-fenders-with-carbon-brake-vent-for-sale":
    "OEM 2019 C7 Corvette ZR1 rear fenders with carbon brake vents. Clean condition and ready to install.",
  "c7-251-corvette-wheels-19-20-gold":
    "Gold C7 Corvette wheels. Front 19×8.5″ at +56mm offset, rear 20×10″ at +79mm offset, 5×120.65 bolt pattern.",
  "brand-new-never-used-or-mounted-aristo-sport-14-3pc-wheels":
    "Brand-new, never-mounted Aristo Sport 3-piece wheels with polished copper outers, flat-black faces and flat-black inner barrels. Built for Corvette in a 5×120 (72.56) fitment — 20×9.5 ET17 and 20×11 ET38. Made in the USA.",
  "oem-take-off-2024-2026-ford-mustang-dark-horse-gt-hood-oxford-white":
    "OEM dealer take-off hood in Oxford White for the 2024–2026 Mustang Dark Horse and GT. May have minimal cosmetic defects.",
  "2024-2025-ford-mustang-mach-e-right-passenger-led-headlight-oem-rj8b13":
    "OEM right/passenger LED headlight for the 2024–2025 Ford Mustang Mach-E. Part number RJ8B13E014AD.",
  "oem-c8-corvette-targa-top-roof":
    "OEM Targa top roof panel in red for the 2020–2026 C8 Corvette.",
};

(async () => {
  const parts = await db.part.findMany({
    where: { active: true },
    select: { slug: true, name: true, shortDescription: true, description: true },
  });

  let changed = 0;
  for (const p of parts) {
    const short = SHORT[p.slug];
    if (!short) {
      console.log(`\n⚠ no SHORT for ${p.slug}`);
      continue;
    }
    const nextName = NAME_FIX[p.slug];
    const nextDesc = BODY[p.slug] ?? short;

    const data: Record<string, string> = { shortDescription: short, description: nextDesc };
    if (nextName) data.name = nextName;

    console.log(`\n• ${p.slug}`);
    if (nextName) console.log(`   NAME→ ${nextName}`);
    console.log(`   SHORT→ ${short}`);
    console.log(`   DESC→ ${nextDesc.replace(/\n/g, " ⏎ ")}`);

    if (APPLY) await db.part.update({ where: { slug: p.slug }, data });
    changed++;
  }
  console.log(`\n${APPLY ? "APPLIED" : "DRY RUN"} — ${changed} products.`);
  process.exit(0);
})();
