/**
 * Catalog importer — ingests the Telegram Desktop export (ChatExport_* folder)
 * into the catalog: groups album photos into products, dedupes repeats, drops
 * non-Chevy/Ford items, parses each caption into structured fields, uploads ALL
 * images to R2 as web-ready WebP, and seeds DRAFT parts (+ vehicles + fitment)
 * into Neon. Writes scripts/catalog-review.csv for owner verification.
 *
 * Source data is seller free-text (prices, fitment, condition typed in
 * captions). We extract faithfully, leave ambiguous fields blank, and import
 * everything as active:false (draft) so the owner approves before go-live.
 *
 *   pnpm tsx --env-file=.env.local scripts/import-catalog.ts [--export <dir>] [--dry] [--force] [--limit N]
 *
 * --dry   parse + write the review sheet only (no R2 upload, no DB writes)
 * --force re-import parts whose slug already exists (re-uploads images)
 * --overrides <json>  owner-curated fixes keyed by Telegram message id (the
 *               group's first post): name, category, price, fitment, skip, draft,
 *               or split a multi-item post into several listings
 * --publish     import curated parts live (active) instead of as drafts; parts
 *               with no price, or marked draft in the overrides, stay drafts
 * --after <id>  only import posts newer than this Telegram message id — use the
 *               last id of the previous export, so parts removed on purpose since
 *               then are not brought back (a repost keeps its original, older id)
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { db } from "@/lib/db";
import { uploadObject, publicUrl } from "@/lib/r2";
import { slugify } from "@/lib/utils";
import { PART_CATEGORIES } from "@/lib/constants";

type Group = { lead: number; caption: string; unix: string; images: string[] };
type Parsed = {
  lead: number;
  draft?: boolean;
  compareAtCents?: number | null;
  name: string;
  slug: string;
  priceCents: number | null;
  condition: "NEW" | "OEM" | "REMANUFACTURED" | "USED";
  make: "Chevrolet" | "Ford" | null;
  model: string | null;
  generation: string | null;
  trim: string | null;
  yearStart: number | null;
  yearEnd: number | null;
  category: string;
  brand: string | null;
  oemPartNumber: string | null;
  mpn: string | null;
  specs: Record<string, string>;
  shortDescription: string;
  description: string;
  images: string[];
  flags: string[];
};

const args = process.argv.slice(2);
const getArg = (k: string, d?: string) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const EXPORT_DIR = getArg("--export", "/home/wice2/Desktop/ChatExport_2026-12-26")!;
const DRY = args.includes("--dry");
const FORCE = args.includes("--force");
const LIMIT = Number(getArg("--limit", "0")) || 0;
const AFTER = Number(getArg("--after", "0")) || 0;
const OVERRIDES = getArg("--overrides");
const PUBLISH = args.includes("--publish");

type Override = Partial<
  Pick<Parsed, "name" | "priceCents" | "compareAtCents" | "category" | "make" | "model" | "generation" | "trim" | "yearStart" | "yearEnd" | "condition" | "brand" | "draft">
> & { skip?: boolean; split?: Override[] };

/** Apply curated fixes. A split fans one post out into several listings that
 *  share its photos and caption. Editing a name re-derives the slug. */
function applyOverrides(list: Parsed[]): Parsed[] {
  if (!OVERRIDES) return list;
  const map = JSON.parse(readFileSync(OVERRIDES, "utf8")) as Record<string, Override>;
  const out: Parsed[] = [];
  const merge = (p: Parsed, o: Override): Parsed => {
    const { skip: _skip, split: _split, ...fields } = o;
    const next: Parsed = { ...p, ...fields, flags: [...p.flags] };
    if (o.name) {
      next.slug = slugify(o.name).slice(0, 70);
      next.shortDescription = o.name;
    }
    if (o.make !== undefined || o.model !== undefined || o.yearStart !== undefined) next.flags = next.flags.filter((f) => !/^NO_(MAKE|MODEL|FITMENT)$/.test(f));
    if (o.priceCents) next.flags = next.flags.filter((f) => f !== "NO_PRICE" && f !== "MULTI_PRICE");
    return next;
  };
  for (const p of list) {
    const o = map[String(p.lead)];
    if (!o) { out.push(p); continue; }
    if (o.skip) continue;
    if (o.split?.length) {
      const base = merge(p, { ...o, split: undefined });
      for (const part of o.split) out.push(merge(base, part));
    } else out.push(merge(p, o));
  }
  return out;
}

const CURRENT_YEAR = new Date().getFullYear();

/* ------------------------------ grouping ------------------------------ */

function textOf(m: Record<string, unknown>): string {
  const t = m.text;
  if (Array.isArray(t)) return t.map((x) => (typeof x === "string" ? x : (x as { text?: string }).text ?? "")).join("");
  return typeof t === "string" ? t : "";
}

function loadGroups(): Group[] {
  const raw = JSON.parse(readFileSync(join(EXPORT_DIR, "result.json"), "utf8")) as {
    messages: Record<string, unknown>[];
  };
  const photos = raw.messages
    .filter((m) => m.type === "message" && m.photo)
    .sort((a, b) => Number(a.id) - Number(b.id));

  const groups: Group[] = [];
  let cur: Group | null = null;
  for (const m of photos) {
    const caption = textOf(m).trim();
    const photo = String(m.photo);
    const unix = String(m.date_unixtime ?? "");
    if (caption) {
      cur = { lead: Number(m.id), caption, unix, images: [photo] };
      groups.push(cur);
    } else if (cur) {
      cur.images.push(photo);
    } else {
      cur = { lead: Number(m.id), caption: "", unix, images: [photo] };
      groups.push(cur);
    }
  }
  return groups;
}

/** Merge exact/near-exact duplicate captions, unioning their images. */
function dedupe(groups: Group[]): Group[] {
  const byKey = new Map<string, Group>();
  for (const g of groups) {
    const key = g.caption.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 140);
    const existing = byKey.get(key);
    if (existing) {
      for (const img of g.images) if (!existing.images.includes(img)) existing.images.push(img);
      // keep the longer caption
      if (g.caption.length > existing.caption.length) existing.caption = g.caption;
    } else {
      byKey.set(key, { ...g, images: [...g.images] });
    }
  }
  return [...byKey.values()];
}

/* ------------------------------ parsing ------------------------------ */

function classifyMake(t: string): "Chevrolet" | "Ford" | "DROP" | null {
  const s = t.toLowerCase();
  if (/\b(dodge|ram\s?\d|chrysler|jeep|toyota|honda|nissan|bmw)\b/.test(s)) return "DROP";
  const chevy = /corvette|camaro|silverado|chevrolet|chevy|\bc[4-8]\b|z06|zr1|z51|stingray|grand sport/.test(s);
  const ford = /mustang|\bford\b|shelby|cobra svt|fox-?body|\bs550\b|\bs197\b|\bsn95\b|mach ?e|dark horse|mercury|cougar/.test(s);
  if (chevy && !ford) return "Chevrolet";
  if (ford && !chevy) return "Ford";
  if (chevy && ford) return "Chevrolet"; // mixed -> lead marque
  return null;
}

function detectModel(t: string, make: string | null): string | null {
  const s = t.toLowerCase();
  if (make === "Chevrolet") {
    if (/corvette|\bc[4-8]\b|z06|zr1|z51|stingray|grand sport/.test(s)) return "Corvette";
    if (/camaro/.test(s)) return "Camaro";
    if (/silverado/.test(s)) return "Silverado 1500";
    return null;
  }
  if (make === "Ford") {
    if (/mach ?e/.test(s)) return "Mustang Mach-E";
    if (/mustang|shelby|cobra svt|fox-?body|s550|s197|sn95|dark horse|cougar/.test(s)) return "Mustang";
    if (/f-?150/.test(s)) return "F-150";
    if (/bronco/.test(s)) return "Bronco";
    return null;
  }
  return null;
}

const CORVETTE_GEN_YEARS: Record<string, [number, number]> = {
  C1: [1953, 1962], C2: [1963, 1967], C3: [1968, 1982], C4: [1984, 1996],
  C5: [1997, 2004], C6: [2005, 2013], C7: [2014, 2019], C8: [2020, CURRENT_YEAR + 1],
};
const MUSTANG_GEN_YEARS: Record<string, [number, number]> = {
  "Fox-body": [1979, 1993], SN95: [1994, 2004], S197: [2005, 2014],
  S550: [2015, 2023], S650: [2024, CURRENT_YEAR + 1],
};

function detectGeneration(t: string, model: string | null): string | null {
  if (model === "Corvette") {
    const m = t.match(/\bC([4-8])\b/i);
    if (m) return `C${m[1]}`;
  }
  if (model === "Mustang") {
    if (/fox-?body/i.test(t)) return "Fox-body";
    if (/\bsn95\b/i.test(t)) return "SN95";
    if (/\bs197\b/i.test(t)) return "S197";
    if (/\bs550\b/i.test(t)) return "S550";
    if (/\bs650\b|dark horse/i.test(t)) return "S650";
  }
  return null;
}

function norm2(yy: number): number {
  return yy >= 50 ? 1900 + yy : 2000 + yy;
}

/** Best-effort year range. Returns [start,end,confident]. */
function detectYears(
  t: string,
  model: string | null,
  generation: string | null,
): { start: number | null; end: number | null; confident: boolean } {
  // 1) explicit 4-digit range
  const r4 = t.match(/\b(19|20)\d{2}\s*[-–/]\s*(19|20)\d{2}\b/);
  if (r4) {
    const nums = r4[0].match(/(19|20)\d{2}/g)!.map(Number);
    return { start: Math.min(...nums), end: Math.max(...nums), confident: true };
  }
  // 2) generation-derived (very reliable for Corvette/Mustang)
  if (generation) {
    const map = model === "Corvette" ? CORVETTE_GEN_YEARS : model === "Mustang" ? MUSTANG_GEN_YEARS : null;
    if (map && map[generation]) return { start: map[generation][0], end: map[generation][1], confident: true };
  }
  // 3) "2024 2025 2026" space-separated run
  const multi = t.match(/\b((19|20)\d{2})(\s+(19|20)\d{2}){1,}\b/);
  if (multi) {
    const nums = multi[0].match(/(19|20)\d{2}/g)!.map(Number);
    return { start: Math.min(...nums), end: Math.max(...nums), confident: true };
  }
  // 4) 2-digit range near the start of the caption (e.g. "14-19", "87-95")
  const head = t.slice(0, 40);
  const r2 = head.match(/\b(\d{2})\s*[-–]\s*(\d{2})\b/);
  if (r2) {
    const a = norm2(Number(r2[1]));
    const b = norm2(Number(r2[2]));
    if (a >= 1953 && b <= CURRENT_YEAR + 1 && a <= b) return { start: a, end: b, confident: true };
  }
  // 5) single 4-digit year
  const one = t.match(/\b(19[5-9]\d|20[0-4]\d)\b/);
  if (one) {
    const y = Number(one[1]);
    return { start: y, end: y, confident: true };
  }
  return { start: null, end: null, confident: false };
}

function detectCondition(t: string): Parsed["condition"] {
  const s = t.toLowerCase();
  if (/\breman(ufactured)?\b/.test(s)) return "REMANUFACTURED";
  if (/\b(brand new|never used|never mounted|new never|like new|new oem)\b/.test(s)) return "NEW";
  if (/\b(used|good condition|great condition|signs of (cosmetic )?wear|barely|pre-?owned|take ?off|takeoff)\b/.test(s)) return "USED";
  if (/\boem\b/.test(s)) return "OEM";
  return "USED"; // marketplace default
}

function detectTrim(t: string): string | null {
  const trims = ["Z06", "ZR1", "Z51", "Grand Sport", "Stingray", "Dark Horse", "GT500", "GT350", "Cobra SVT", "Shelby", "GT"];
  for (const tr of trims) if (new RegExp(`\\b${tr.replace(/ /g, "\\s*")}\\b`, "i").test(t)) return tr;
  return null;
}

function detectCategory(t: string): string {
  const s = t.toLowerCase();
  const rules: [RegExp, string][] = [
    [/seat|console|climate|a\/c|heat|dash|switch|button|floor mat|woodgrain|steering wheel|interior|paddle shift|door panel|door card/, "Interior"],
    [/brake|caliper|rotor|\bpad\b|brembo/, "Brakes"],
    [/wheel|rim|\btire\b|center cap|michelin/, "Wheels & Tires"],
    [/exhaust|catback|cat-back|corsa|header|mid-?pipe|muffler/, "Exhaust"],
    [/intake|cold air|afe|supercharger|headers|edelbrock/, "Performance"],
    [/suspension|strut|spring|shock|control arm|steeda|sway bar|coilover/, "Suspension & Steering"],
    [/transmission|t-?5|5 speed|clutch|driveshaft|differential|gearbox/, "Transmission & Drivetrain"],
    [/radiator|coolant|cooling|water pump/, "Cooling"],
    [/wiring|harness|headlight|taillight|tail light|led|alternator|battery|ecu|sensor/, "Electrical"],
    [/crank|camshaft|cylinder|piston|engine|motor|block|manifold/, "Engine"],
    [/targa|t-?top|hard\s?top|convertible top|roof panel|\broof\b/, "Roofs & Tops"],
    [/\bhood\b|bonnet|cowl/, "Hoods"],
    [/bumper|spoiler|\bwing\b|splitter|diffuser|\bchin\b|ground effect|\baero\b|air dam|valance|\blip\b/, "Bumpers & Aero"],
    [/fender|quarter panel|wide ?body|body panel|\bpillar\b|tailgate|\bpanel\b/, "Fenders & Body Panels"],
    [/grille|grill|mirror/, "Fenders & Body Panels"],
  ];
  // Electrical (lights) should beat Body for taillights/headlights.
  if (/tail ?light|head ?light|\bled\b/.test(s)) return "Electrical";
  for (const [re, cat] of rules) if (re.test(s)) return cat;
  return "Accessories";
}

function parsePrice(t: string): number | null {
  // Sellers type prices every way: "$1,000", "$600 shipped", "1100$", "Asking 700
  // shipped", "Price 650". Take the first "$N", then "N$", then "asking/price N".
  const patterns = [
    /\$\s?(\d[\d,]*)(?:\.(\d{2}))?/,
    /(\d[\d,]*)(?:\.(\d{2}))?\s?\$/,
    /\b(?:asking|price)\s*(?:is|:)?\s*(\d[\d,]*)(?:\.(\d{2}))?/i,
  ];
  for (const re of patterns) {
    const m = t.match(re);
    if (!m) continue;
    const dollars = Number(m[1]!.replace(/,/g, ""));
    const cents = m[2] ? Number(m[2]) : 0;
    if (Number.isFinite(dollars) && dollars > 0) return dollars * 100 + cents;
  }
  return null;
}

/** More than one price in a caption usually means several items in one post. */
function priceCount(t: string): number {
  return (t.match(/\$\s?\d[\d,]*|\d[\d,]*\s?\$/g) ?? []).length;
}

/** Extract eBay-style "Label\nValue" structured pairs into a specs map. */
function parseSpecs(caption: string): { specs: Record<string, string>; oem: string | null; mpn: string | null; brand: string | null } {
  const labels = [
    "Brand", "Type", "OE/OEM Part Number", "Manufacturer Part Number", "Interchange Part Number",
    "Superseded Part Number", "Item Number", "Color", "Material", "Universal Fitment",
    "Vintage Part", "Placement on Vehicle", "Country of Origin", "Performance Part",
    "Fitment Type", "Warranty", "Quantity", "Surface Finish", "Number of Pieces",
  ];
  const lines = caption.split(/\n/).map((l) => l.trim());
  const specs: Record<string, string> = {};
  for (let i = 0; i < lines.length; i++) {
    const label = labels.find((l) => lines[i].toLowerCase() === l.toLowerCase());
    if (label && lines[i + 1] && !labels.some((l) => lines[i + 1].toLowerCase() === l.toLowerCase())) {
      specs[label] = lines[i + 1];
    }
  }
  const oem = specs["OE/OEM Part Number"] ?? null;
  const mpn = specs["Manufacturer Part Number"] ?? specs["Interchange Part Number"] ?? null;
  const brand = specs["Brand"] ?? null;
  return { specs, oem, mpn, brand };
}

function cleanName(firstLine: string): string {
  return firstLine
    .replace(/\$\s?[\d][\d,]*(\.\d{2})?\s*(shipped)?/gi, "") // strip price
    .replace(/[“”"]/g, "")
    .replace(/\s*[-–]\s*$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 95);
}

function parse(g: Group): Parsed | null {
  const caption = g.caption.replace(/\r/g, "").trim();
  const make = classifyMake(caption);
  if (make === "DROP") return null; // non Chevy/Ford

  // Build the name from the leading lines, folding past pure year/make/price
  // "header" lines until there's a real part descriptor.
  const nlines = caption
    .split(/\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => !/^\$?\s?[\d.,]+\s*(shipped|obo)?\.?$/i.test(l)); // drop pure-price lines
  const meaningful = (s: string) =>
    s
      .replace(/\b(19|20)\d{2}\b/g, "")
      .replace(/\b\d{2}\s*[-–]\s*\d{2}\b/g, "")
      .replace(/\b(chevrolet|chevy|ford|oem|gm|for sale|brand new|used|new)\b/gi, "")
      .replace(/[^a-z0-9]/gi, "").length;
  let name = nlines[0] ?? "Part";
  let li = 1;
  while (li < nlines.length && meaningful(name) < 12) {
    name += " " + nlines[li];
    li++;
  }
  name = cleanName(name) || cleanName(nlines.slice(0, 2).join(" ")) || `Part ${g.lead}`;

  const model = detectModel(caption, make);
  const generation = detectGeneration(caption, model);
  const { start, end, confident } = detectYears(caption, model, generation);
  const trim = detectTrim(caption);
  const condition = detectCondition(caption);
  const category = detectCategory(caption);
  const priceCents = parsePrice(caption);
  const { specs, oem, mpn, brand } = parseSpecs(caption);

  const flags: string[] = [];
  if (priceCents === null) flags.push("NO_PRICE");
  if (priceCount(caption) > 1) flags.push("MULTI_PRICE");
  if ((caption.match(/\$\s?\d/g) ?? []).length > 1) flags.push("MULTI_PRICE");
  if (!make) flags.push("NO_MAKE");
  if (!model) flags.push("NO_MODEL");
  if (!confident) flags.push("NO_FITMENT");

  const short = caption.split(/\n/).filter(Boolean).slice(0, 2).join(" — ").slice(0, 200);

  return {
    lead: g.lead,
    name,
    slug: slugify(name).slice(0, 70) || `part-${g.lead}`,
    priceCents,
    condition,
    make: make,
    model,
    generation,
    trim,
    yearStart: start,
    yearEnd: end,
    category,
    brand,
    oemPartNumber: oem,
    mpn,
    specs,
    shortDescription: short,
    description: caption,
    images: g.images,
    flags,
  };
}

/* ------------------------------ R2 upload ------------------------------ */

async function uploadImages(p: Parsed): Promise<{ url: string; alt: string; position: number }[]> {
  const out: { url: string; alt: string; position: number }[] = [];
  for (let i = 0; i < p.images.length; i++) {
    const srcPath = join(EXPORT_DIR, p.images[i]);
    if (!existsSync(srcPath)) {
      console.warn(`    ! missing image ${p.images[i]}`);
      continue;
    }
    const webp = await sharp(readFileSync(srcPath))
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    const key = `parts/${p.slug}/${i + 1}.webp`;
    if (!DRY) await uploadObject({ key, body: webp, contentType: "image/webp" });
    out.push({
      url: publicUrl(key),
      alt: i === 0 ? p.name : `${p.name} — photo ${i + 1}`,
      position: i,
    });
  }
  return out;
}

/* ------------------------------ DB seed ------------------------------ */

async function ensureCategories(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  for (const name of [...PART_CATEGORIES, "Accessories"]) {
    const slug = slugify(name);
    const cat = await db.partCategory.upsert({
      where: { slug },
      update: {},
      create: { name, slug },
    });
    map.set(name, cat.id);
  }
  return map;
}

async function ensureVehiclesAndFitment(partId: string, p: Parsed) {
  if (!p.make || !p.model || p.yearStart == null || p.yearEnd == null) return 0;
  const span = p.yearEnd - p.yearStart;
  if (span < 0 || span > 70) return 0;
  let n = 0;
  for (let year = p.yearStart; year <= p.yearEnd; year++) {
    // Upsert by the deterministic unique slug (make-model-year). Avoids the
    // Prisma null-composite-key quirk, and dedupes vehicles shared by parts.
    const slug = `${slugify(p.make)}-${slugify(p.model)}-${year}`;
    const vehicle = await db.vehicle.upsert({
      where: { slug },
      update: { generation: p.generation ?? undefined },
      create: { make: p.make, model: p.model, year, generation: p.generation ?? undefined, slug },
    });
    await db.fitment.upsert({
      where: { partId_vehicleId: { partId, vehicleId: vehicle.id } },
      update: { notes: p.trim ?? undefined },
      create: { partId, vehicleId: vehicle.id, notes: p.trim ?? undefined },
    });
    n++;
  }
  return n;
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = base;
  let i = 2;
  while (await db.part.findUnique({ where: { slug } })) {
    if (FORCE) return slug; // caller handles existing
    slug = `${base}-${i++}`;
  }
  return slug;
}

/* ------------------------------ main ------------------------------ */

async function main() {
  console.log(`Catalog import from ${EXPORT_DIR}${DRY ? "  [DRY RUN]" : ""}`);
  // dedupe() keeps the earliest post's id, so a repost of an old listing stays
  // on the old side of --after and is not imported again.
  const groups = dedupe(loadGroups()).filter((g) => g.lead > AFTER);
  let parsed = applyOverrides(groups.map(parse).filter((x): x is Parsed => x !== null));
  if (LIMIT) parsed = parsed.slice(0, LIMIT);
  console.log(`Groups: ${groups.length} → in-brand products: ${parsed.length}`);

  // Review sheet (always written).
  const header = [
    "idx", "name", "price_usd", "condition", "make", "model", "generation",
    "trim", "year_start", "year_end", "category", "brand", "oem_part", "images", "slug", "flags",
  ];
  const rows = parsed.map((p, i) => [
    i + 1, p.name, p.priceCents != null ? (p.priceCents / 100).toFixed(2) : "",
    p.condition, p.make ?? "", p.model ?? "", p.generation ?? "", p.trim ?? "",
    p.yearStart ?? "", p.yearEnd ?? "", p.category, p.brand ?? "", p.oemPartNumber ?? "",
    p.images.length, p.slug, p.flags.join("|"),
  ]);
  const csv = [header, ...rows]
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  writeFileSync(join(process.cwd(), "scripts", "catalog-review.csv"), csv);
  console.log("Review sheet → scripts/catalog-review.csv");

  if (DRY) {
    const flagged = parsed.filter((p) => p.flags.length);
    console.log(`\nFlagged for review: ${flagged.length}`);
    for (const p of flagged) console.log(`  [${p.flags.join(",")}] ${p.name}`);
    return;
  }

  const catMap = await ensureCategories();
  let created = 0, skipped = 0, imgCount = 0, fitCount = 0;

  for (let i = 0; i < parsed.length; i++) {
    const p = parsed[i];
    try {
      if (await db.deletedSlug.findUnique({ where: { slug: p.slug } })) {
        skipped++; // removed on purpose — never resurrect
        continue;
      }
      const existing = await db.part.findUnique({ where: { slug: p.slug } });
      if (existing && !FORCE) {
        skipped++;
        continue;
      }
      const slug = existing ? p.slug : await uniqueSlug(p.slug);
      p.slug = slug;

      console.log(`[${i + 1}/${parsed.length}] ${p.name}  (${p.images.length} imgs)`);
      const images = await uploadImages(p);
      imgCount += images.length;

      const data = {
        name: p.name,
        slug,
        condition: p.condition,
        priceCents: p.priceCents ?? 0,
        compareAtCents: p.compareAtCents ?? undefined,
        stock: 1,
        // DRAFT unless --publish; never live without a price or when curated as a draft.
        active: PUBLISH && !p.draft && (p.priceCents ?? 0) > 0,
        brand: p.brand ?? undefined,
        oemPartNumber: p.oemPartNumber ?? undefined,
        mpn: p.mpn ?? undefined,
        shortDescription: p.shortDescription,
        description: p.description,
        specs: Object.keys(p.specs).length ? p.specs : undefined,
        metaTitle: p.name,
        metaDescription: p.shortDescription,
        categoryId: catMap.get(p.category) ?? undefined,
      };

      const part = existing
        ? await db.part.update({ where: { id: existing.id }, data })
        : await db.part.create({ data });

      if (existing) await db.partImage.deleteMany({ where: { partId: part.id } });
      for (const img of images) {
        await db.partImage.create({ data: { partId: part.id, url: img.url, alt: img.alt, position: img.position } });
      }

      fitCount += await ensureVehiclesAndFitment(part.id, p);
      created++;
    } catch (e) {
      console.error(`  ✗ failed: ${p.name}:`, (e as Error).message);
    }
  }

  console.log(`\nDone. parts: ${created} created/updated, ${skipped} skipped (exist); images: ${imgCount}; fitment rows: ${fitCount}`);
  console.log(PUBLISH ? "Curated parts imported LIVE; unpriced or draft-marked parts stay drafts." : "All parts imported as DRAFT (active:false). Review in /admin, then activate.");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
