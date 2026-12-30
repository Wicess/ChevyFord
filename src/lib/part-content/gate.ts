import { partContentSchema, unsupportedClaims, wordCount, type PartContent } from "@/lib/part-content";
import type { Gated, PartInput } from "./types";
import { listingText } from "./input";

/**
 * The gate every generated page passes before it is stored: schema, unsupported claims,
 * word-count bands, sources, non-affiliation, price, compliance and unique wording.
 * Returns human-readable problems the writer can be shown on its one retry.
 */

const AFFILIATION: [RegExp, string][] = [
  [/\b(?:gm|ford|chevrolet|chevy)[- ](?:approved|certified|authorized|backed|recommended)\b/i, "implies manufacturer approval"],
  [/\b(?:recommended|approved|certified) by (?:gm|general motors|ford|chevrolet|chevy)\b/i, "implies manufacturer approval"],
  [/\b(?:partner(?:ship)? with|affiliated with|on behalf of|sponsored by) (?:gm|general motors|ford|chevrolet|chevy)\b/i, "implies affiliation"],
  [/\b(?:oem|factory|original)[- ]quality\b/i, "quality claim (OEM quality)"],
  [/\b(?:does not|doesn't|do not|don't|cannot|can't) ship\b/i, "don't-ship copy (we ship to all 50 states)"],
  [/\b(?:ebay|craigslist|offerup|facebook marketplace|marketplace)\b/i, "marketplace noise"],
  [/\b(?:I|I'm|I've|my|me)\b/, "first person"],
  [/\b(?:we|our|ours|us)\b/, "first person"],
  [/!/, "exclamation mark"],
  [/\p{Extended_Pictographic}/u, "emoji"],
  [/\b(?:brand new|mint condition|flawless|pristine|perfect condition)\b/i, "condition claim the listing must make"],
];

const PRICE = [/\$\s?\d/, /\b\d[\d,]*(?:\.\d\d)?\s?(?:dollars|bucks|usd)\b/i];

function allText(c: PartContent): string {
  return [
    c.summary,
    ...c.overview,
    ...c.uses,
    ...c.keyFacts.map((k) => `${k.label}: ${k.value}`),
    c.fitmentNotes ?? "",
    ...(c.installation ? [...c.installation.notes, ...(c.installation.toolsAndHardware ?? [])] : []),
    ...(c.buyingGuide ?? []),
    ...c.faqs.flatMap((f) => [f.question, f.answer]),
    c.seo.metaTitle,
    c.seo.metaDescription,
    ...(c.imageAlts ?? []),
  ].join("\n");
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type GateOptions = {
  /** Source URLs the research actually returned. Required for non-template, non-owner content. */
  allowedSourceUrls?: string[];
  /** Extra evidence text (research notes) that part numbers/mileage may be traced to. */
  evidence?: string;
  /** Owner-written text: hard rules (claims, affiliation, price, compliance) still apply; length bands and sources do not. */
  owner?: boolean;
};

export function gateContent(raw: unknown, part: PartInput, opts: GateOptions = {}): Gated {
  const parsed = partContentSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, problems: parsed.error.issues.slice(0, 8).map((i) => `schema: ${i.path.join(".")} ${i.message}`) };
  }
  const c = parsed.data;
  const problems: string[] = [];
  const listing = listingText(part);
  const evidence = `${listing}\n${opts.evidence ?? ""}`;
  const hay = allText(c);
  // FAQ questions are the buyer's voice ("Will this fit my Z06?"): first person is natural there.
  const hayNoQ = allText({ ...c, faqs: c.faqs.map((f) => ({ ...f, question: "" })) });

  if (!opts.owner) {
    const sw = wordCount(c.summary);
    if (sw < 40 || sw > 60) problems.push(`summary is ${sw} words; it must be 40 to 60`);
    if (c.faqs.length < 5 || c.faqs.length > 8) problems.push(`${c.faqs.length} FAQs; write 5 to 8`);
    for (const f of c.faqs) {
      const n = wordCount(f.answer);
      if (n < 25 || n > 70) problems.push(`FAQ "${f.question.slice(0, 50)}" answer is ${n} words; it must be 25 to 70`);
    }
    if (c.overview.length < 2) problems.push("overview needs at least 2 paragraphs");
  }

  for (const m of unsupportedClaims(c, listing)) problems.push(`unsupported claim "${m}": remove it or use the listing's own words`);
  for (const [re, why] of AFFILIATION) {
    const m = (why === "first person" ? hayNoQ : hay).match(re);
    if (m && !(/^\w/.test(m[0]) ? new RegExp(`\\b${esc(m[0])}\\b`, "i") : new RegExp(esc(m[0]))).test(listing)) problems.push(`"${m[0]}": ${why}`);
  }
  for (const re of PRICE) if (re.test(hay)) problems.push("price appears in copy; remove it");

  // Part numbers and mileage must trace to the listing or the research notes.
  for (const m of new Set(hay.match(/\b\d{7,8}\b/g) ?? [])) {
    if (!evidence.includes(m)) problems.push(`number ${m} is not in the listing or the research notes`);
  }
  for (const m of new Set(hay.match(/\b\d{1,3}(?:,\d{3})+\s?(?:miles|mi)\b|\b\d{4,6}\s?(?:miles|mi)\b/gi) ?? [])) {
    if (!evidence.toLowerCase().includes(m.toLowerCase())) problems.push(`mileage "${m}" is not in the listing`);
  }

  if (part.offRoadOnly && !/off-road|off road/i.test(hay)) problems.push("part is flagged off-road only; the copy must say so plainly");
  if (part.carbEo && !/carb/i.test(hay)) problems.push("part has a CARB EO number; the copy should mention CARB");
  if (part.condition === "USED" && /\bnew\b/i.test(c.summary) && !/\bnew\b/i.test(listing)) problems.push('used part: summary says "new"');

  const seen = new Set<string>();
  for (const p of [...c.overview, ...(c.buyingGuide ?? [])]) {
    const k = p.slice(0, 80).toLowerCase();
    if (seen.has(k)) problems.push(`duplicated paragraph "${k.slice(0, 40)}"`);
    seen.add(k);
  }

  if (!opts.owner && (c.generatedBy === "claude-research" || c.generatedBy === "agent-research")) {
    if (c.sources.length === 0) problems.push("no sources");
    if (opts.allowedSourceUrls) {
      const ok = new Set(opts.allowedSourceUrls);
      for (const s of c.sources) if (!ok.has(s.url)) problems.push(`source ${s.url} was not returned by the search`);
    }
  }
  if (c.generatedBy === "template" && c.sources.length > 0) problems.push("template content must not cite sources");

  return problems.length ? { ok: false, problems } : { ok: true, content: c };
}
