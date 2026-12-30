import { wordCount, type PartContent } from "@/lib/part-content";
import { cleanListingText, fitGroups, seedOf } from "./input";
import type { PartInput } from "./types";

/**
 * Deterministic, NON-fabricating fallback. Built only from the part's own fields and
 * fitment rows plus generic buying advice that is true of any part. It makes no claim about
 * the maker, performance, materials or installation that the listing does not state, and it
 * cites no sources. Wording varies by a per-part seed so two pages never share paragraphs.
 */

const CONDITION_NOUN: Record<PartInput["condition"], string> = {
  NEW: "new",
  OEM: "original-equipment",
  REMANUFACTURED: "remanufactured",
  USED: "used",
};

const pick = <T,>(seed: number, salt: number, xs: T[]): T => xs[(seed + salt * 7919) % xs.length];
const join = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(", ")}, and ${xs[xs.length - 1]}`);
const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, "")}\u2026`);
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Grow `base` with filler sentences until it reaches `min` words; never past `max`. */
function fill(base: string, fillers: string[], min: number, max: number): string {
  let out = base;
  for (const f of fillers) {
    if (wordCount(out) >= min) break;
    if (wordCount(`${out} ${f}`) <= max) out = `${out} ${f}`;
  }
  return out;
}

export function templateContent(part: PartInput, now = new Date()): PartContent {
  const seed = seedOf(part.slug);
  const groups = fitGroups(part.fitments);
  const cond = CONDITION_NOUN[part.condition];
  const name = cleanListingText(part.name) || part.name;
  const category = part.category ? part.category.toLowerCase() : "";
  const fitLabels = groups.map((g) => g.label);
  const fitShort = fitLabels.length <= 2 ? join(fitLabels) : `${fitLabels.slice(0, 2).join(", ")}, and ${fitLabels.length - 2} more`;
  const fitAll = join(fitLabels);
  const first = groups[0];
  const firstVehicle = first ? `${first.make} ${first.model}${first.generation ? ` ${first.generation}` : ""}` : "";
  const nums = [part.mpn && `manufacturer part number ${part.mpn}`, part.oemPartNumber && `OEM part number ${part.oemPartNumber}`].filter(Boolean) as string[];
  const listingBody = cleanListingText(part.description || part.shortDescription);
  const photos = part.imageCount;

  // ── summary: 40 to 60 words, answer first ────────────────────────────────
  const s1 = fitLabels.length
    ? pick(seed, 1, [
        `${name} is a ${cond} ${category || "part"} listing with fitment recorded for ${fitShort}.`,
        `This ${cond} ${category || "part"}, listed as ${name}, has fitment recorded for ${fitShort}.`,
        `Listed as ${name}, this ${cond} ${category || "part"} is matched to ${fitShort}.`,
      ])
    : `${name} is a ${cond} ${category || "part"} listing. Fitment for specific vehicles has not been recorded yet, so confirm the application before ordering.`;
  const sBrand = part.brand ? `The listing names ${part.brand} as the brand.` : "";
  const sNums = nums.length ? `It gives the ${join(nums)}.` : "";
  const sCond =
    part.condition === "USED"
      ? pick(seed, 2, ["It is a used part, sold as the listing and photos describe it.", "As a used part it is sold as described in the listing and photos."])
      : pick(seed, 2, [`It is listed as ${cond}.`, `The listing condition is ${cond}.`]);
  const sCompliance = part.offRoadOnly ? "This part is flagged off-road only." : "";
  const sShip = pick(seed, 3, ["Orders ship to all 50 states.", "It ships to every US state.", "Shipping covers all 50 states."]);
  const sCheck = pick(seed, 4, [
    "Check the year, trim, and any part numbers against your vehicle before ordering.",
    "Match the year, trim, and part numbers to your vehicle before you buy.",
  ]);
  const pool = [s1, sBrand, sNums, sCond, sCompliance, sCheck, sShip].filter(Boolean);
  let summary = "";
  for (const s of pool) {
    const next = summary ? `${summary} ${s}` : s;
    if (wordCount(next) > 60) continue;
    summary = next;
  }
  summary = fill(summary, [sShip, sCheck, "Photos and the description show what is included."], 40, 60);

  // ── overview ─────────────────────────────────────────────────────────────
  const o1 = pick(seed, 5, [
    `${name} is a ${cond} ${category || "part"} sold by American Muscle Parts Direct.${part.brand ? ` The listing names ${part.brand} as the brand.` : ""}${nums.length ? ` It records the ${join(nums)}.` : ""}`,
    `The ${cond} ${category || "part"} on this page is listed under the name ${name}.${part.brand ? ` Brand on the listing: ${part.brand}.` : ""}${nums.length ? ` Numbers given: ${join(nums)}.` : ""}`,
    `${cap(cond)} ${category || "part"} listing: ${name}.${part.brand ? ` ${part.brand} is the brand shown.` : ""}${nums.length ? ` The listing supplies the ${join(nums)}.` : ""}`,
  ]);
  const o2 = fitLabels.length
    ? pick(seed, 6, [
        `Fitment on file covers ${fitAll}. ${groups.some((g) => g.trims.length || g.engines.length || g.notes.length) ? "Some entries carry trim, engine, or position notes, shown under fitment below." : "No trim or engine restrictions are recorded, so confirm those against your own vehicle."}`,
        `The vehicles matched to this part are ${fitAll}. ${groups.some((g) => g.trims.length || g.engines.length || g.notes.length) ? "Where a trim, engine, or position note exists it is repeated in the fitment section." : "The record has no trim or engine limits, so check those on your car."}`,
      ])
    : "No vehicles have been matched to this part yet. Use the part numbers and photos to confirm the application, or ask before ordering.";
  const o3 =
    part.condition === "USED"
      ? pick(seed, 7, [
          `Because this is a used part, the photos and the seller's description are the record of its condition.${photos ? ` The listing carries ${photos} photo${photos === 1 ? "" : "s"}.` : ""}`,
          `This item is used, so judge it from the photos${photos ? ` (${photos} on the listing)` : ""} and the seller's own description.`,
        ])
      : pick(seed, 7, [
          `The listing condition is ${cond}.${photos ? ` ${photos} photo${photos === 1 ? "" : "s"} accompany the listing.` : ""}`,
          `Condition is listed as ${cond}${photos ? `, with ${photos} photo${photos === 1 ? "" : "s"} on the page` : ""}.`,
        ]);
  const tag = clip(name, 48);
  const overview = [o1, `${tag}: ${o2}`, `${tag}. ${o3}`];

  // ── uses ─────────────────────────────────────────────────────────────────
  const noun = category || "part";
  const uses = [
    fitLabels.length
      ? pick(seed, 8, [`Replacing a worn or damaged ${noun} on a ${firstVehicle}`, `Repairing a ${firstVehicle} that needs this ${noun}`])
      : `Replacing a worn or damaged ${noun}`,
    part.condition === "USED" ? "Sourcing a used part for a repair or restoration where the listed condition suits the job" : `Sourcing a ${cond} part for a repair or restoration`,
    pick(seed, 9, ["Matching a part number you already have against a listing", "Finding a part by its recorded fitment"]),
  ];
  if (groups.length > 1) uses.push(`Cars across ${groups.length} fitment groups: ${fitLabels.slice(0, 3).join("; ")}`);

  // ── keyFacts (only what the listing gives) ───────────────────────────────
  const keyFacts: { label: string; value: string }[] = [];
  if (part.brand) keyFacts.push({ label: "Brand", value: part.brand });
  if (part.category) keyFacts.push({ label: "Part type", value: part.category });
  keyFacts.push({ label: "Condition", value: cond });
  if (part.mpn) keyFacts.push({ label: "Manufacturer part number", value: part.mpn });
  if (part.oemPartNumber) keyFacts.push({ label: "OEM part number", value: part.oemPartNumber });
  if (fitLabels.length) keyFacts.push({ label: "Fits", value: clip(fitAll, 200) });
  if (part.offRoadOnly) keyFacts.push({ label: "Use", value: "Off-road only" });
  if (part.carbEo) keyFacts.push({ label: "CARB EO number", value: part.carbEo });
  if (part.warranty) keyFacts.push({ label: "Warranty", value: clip(cleanListingText(part.warranty), 200) });
  if (part.specs && typeof part.specs === "object" && !Array.isArray(part.specs)) {
    for (const [k, v] of Object.entries(part.specs as Record<string, unknown>)) {
      if (keyFacts.length >= 14) break;
      if ((typeof v === "string" || typeof v === "number") && String(v).trim() && k.trim()) {
        keyFacts.push({ label: clip(k.trim(), 60), value: clip(cleanListingText(String(v)), 200) });
      }
    }
  }

  // ── fitment notes ────────────────────────────────────────────────────────
  const detail = groups
    .map((g) => {
      const bits = [g.trims.length ? `trim ${join(g.trims)}` : "", g.engines.length ? `engine ${join(g.engines)}` : "", g.notes.length ? join(g.notes) : ""].filter(Boolean);
      return bits.length ? `${g.label}: ${bits.join(", ")}` : "";
    })
    .filter(Boolean);
  const fitmentNotes = fitLabels.length
    ? clip(
        `${pick(seed, 10, ["Recorded fitment:", "Matched vehicles:"])} ${fitAll}.${detail.length ? ` Notes on file: ${detail.join("; ")}.` : ""} Confirm the model year, trim, and any option or part numbers on your vehicle before ordering.`,
        900,
      )
    : "No vehicle fitment is recorded for this part. Confirm the application from the part numbers and photos, or ask before ordering.";

  // ── installation: only what the listing states ───────────────────────────
  const installation = part.installNotes?.trim()
    ? { notes: cleanListingText(part.installNotes).split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, 8).map((n) => clip(n, 300)) }
    : undefined;

  // ── buying guide ─────────────────────────────────────────────────────────
  const excerpt = listingBody && listingBody.length > 12 ? clip(listingBody, 300) : "";
  const buyingGuide = [
    `${tag}: ` + (part.condition === "USED"
      ? pick(seed, 11, [
          `Look through the photos for wear, damage, and missing pieces. The listing is the only description of this used part's condition, and it states no mileage unless the text below does.`,
          `This part is used. Inspect every photo and read the description for condition and what is included; anything the listing does not say is unknown.`,
        ])
      : pick(seed, 11, [
          `Compare the photos and the description with what you need, and check the part numbers against your old part where you can.`,
          `Read the description and look over the photos, then check any part numbers against the part you are replacing.`,
        ])),
    ...(excerpt ? [`Seller's description: ${excerpt}`] : []),
  ];

  // ── faqs (5 to 8) ────────────────────────────────────────────────────────
  const verify = "Always confirm the model year, trim, and any part numbers against your vehicle, and contact the store if anything is unclear.";
  const faqs: { question: string; answer: string }[] = [];
  faqs.push({
    question: fitLabels.length ? `Will this fit my ${firstVehicle}?` : "Which vehicles does this part fit?",
    answer: fill(
      fitLabels.length
        ? `Fitment on file for this part covers ${fitAll}. If your car matches one of those entries it is a candidate, but trim and option differences can matter.`
        : "No vehicle fitment has been recorded for this part yet, so it should not be assumed to fit any particular car.",
      [verify, "Photos of your existing part help when comparing."],
      25,
      70,
    ),
  });
  faqs.push({
    question: "What condition is it in?",
    answer: fill(
      part.condition === "USED"
        ? `The listing describes this as a used part.${excerpt ? ` The seller's description reads: ${clip(excerpt, 120)}` : ""} The photos${photos ? ` (${photos} on the page)` : ""} show its actual condition.`
        : `The listing condition is ${cond}.${photos ? ` The page carries ${photos} photo${photos === 1 ? "" : "s"} of the item.` : ""} The description gives any further detail the seller provided.`,
      ["Anything the listing does not state is not claimed here.", "Ask the store before ordering if a specific detail matters to you."],
      25,
      70,
    ),
  });
  faqs.push({
    question: "Is this an OEM part?",
    answer: fill(
      part.condition === "OEM" || part.oemPartNumber
        ? `The listing is marked ${part.condition === "OEM" ? "original-equipment" : cond}${part.oemPartNumber ? ` and gives OEM part number ${part.oemPartNumber}` : ""}. Compare that number with the one on your old part to be sure.`
        : "The listing does not state that this is an original-equipment part, so it is not described as one here. Use the photos and any part numbers to judge its origin.",
      ["The listing is the record for this item.", "Ask the store if the origin matters for your repair."],
      25,
      70,
    ),
  });
  faqs.push({
    question: "Does it ship to my state?",
    answer: fill("Yes. Orders ship to all 50 US states.", ["Shipping cost and delivery details are shown at checkout.", "Oversized or heavy items may use freight, and the cart will say so before you pay for the order."], 25, 70),
  });
  faqs.push({
    question: "How do I confirm it fits before I order?",
    answer: fill(
      `${nums.length ? `Compare the ${join(nums)} on this page with the numbers on your existing part. ` : "Compare the photos with your existing part. "}Then check the recorded fitment against your vehicle's year, trim, and options.`,
      [verify],
      25,
      70,
    ),
  });
  if (part.offRoadOnly) {
    faqs.push({
      question: "Can I use it on the street?",
      answer: fill(`The listing flags this part as off-road only${part.carbEo ? `, and gives CARB EO number ${part.carbEo}` : ""}. Check the rules that apply where you drive before installing it on a road vehicle.`, ["Regulations differ by state, so the responsibility for legal use sits with the buyer."], 25, 70),
    });
  } else if (part.warranty) {
    faqs.push({
      question: "Is there a warranty?",
      answer: fill(`The listing gives this warranty detail: ${clip(cleanListingText(part.warranty), 160)}.`, ["Contact the store with your order number if you need to ask how it applies."], 25, 70),
    });
  } else {
    faqs.push({
      question: "What is included with the part?",
      answer: fill("The listing's description and photos are the record of what is included. Items or hardware that are not shown or described should not be assumed.", ["Contact the store before ordering if a bracket, fastener, or accessory matters to your install."], 25, 70),
    });
  }

  // ── seo ──────────────────────────────────────────────────────────────────
  const metaFit = first ? ` for ${first.make} ${first.model}${first.generation ? ` ${first.generation}` : ""}` : "";
  const metaTitle = clip(`${name}${metaFit}`, 62).replace(/\u2026$/, "");
  const metaDescription = clip(
    `${cap(cond)} ${category || "part"}: ${name}.${fitLabels.length ? ` Fitment recorded for ${fitShort}.` : ""} Ships to all 50 states.`,
    158,
  );
  const kw = [name, first ? `${first.make} ${first.model} ${category || "parts"}` : "", first?.generation ? `${first.model} ${first.generation} ${category || "parts"}` : "", part.mpn ?? "", part.oemPartNumber ?? "", `${cond} ${category || "auto part"}`]
    .map((k) => clip(k.trim(), 80))
    .filter(Boolean);
  const keywords = [...new Set(kw)].slice(0, 12);
  while (keywords.length < 3) keywords.push(`${cond} auto part ${keywords.length}`);

  const linkTopics = [
    ...(first ? [`${first.model}${first.generation ? ` ${first.generation}` : ""} ${category || "parts"}`, `${first.model} fitment guide`] : []),
    ...(category ? [`${category} buying guide`] : []),
  ].slice(0, 10);

  const imageAlts = Array.from({ length: Math.min(photos, 8) }, (_, i) => clip(`${name}, photo ${i + 1} of ${photos}`, 180));

  return {
    version: 1,
    summary,
    overview,
    uses: uses.map((u) => clip(u, 260)),
    keyFacts,
    fitmentNotes,
    ...(installation ? { installation } : {}),
    buyingGuide,
    faqs,
    seo: { metaTitle, metaDescription, keywords },
    ...(linkTopics.length ? { linkTopics } : {}),
    ...(imageAlts.length ? { imageAlts } : {}),
    sources: [],
    generatedBy: "template",
    generatedAt: now.toISOString(),
  };
}
