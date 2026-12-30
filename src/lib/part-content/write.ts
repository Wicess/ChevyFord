import { fitGroups } from "./input";
import { listingBrief } from "./research";
import type { LlmClient, PartInput, Research } from "./types";

/**
 * WRITER: second call, structured output. The model returns the page body; code (not the
 * model) sets version, generatedBy, generatedAt, and resolves sources from the allowed list.
 * The result is still untrusted: gate.ts checks it.
 */

export const WRITER_SYSTEM = `You write the product page content for ONE auto part sold by American Muscle Parts Direct, a US store for Chevrolet and Ford parts that lives on organic search. The page must be the most useful, specific, honest page on the web for this part, and quotable by search engines and AI answer engines.

HARD RULES (a violation is a defect and the page is discarded):
1. No claim the data cannot support. Every fact comes from the seller's listing or the research notes. No horsepower, torque, mpg or dyno numbers, no "gains", and never "best", "perfect", "guaranteed", "like new", "OEM quality" unless the listing says it or a maker publishes it in the notes. Never invent part numbers, years, dimensions or compatibility. If sources disagree, say less.
2. Nominative fair use. Write "Fits the 2006-2013 Corvette C6 Z06" or "Compatible with". Never "official", "authorized", "endorsed", "licensed", and never imply General Motors, Ford or Chevrolet affiliation or approval.
3. Used and one-off items are described from the listing: mileage, condition, what is included. If the listing is silent about something, say nothing about it. Never upgrade the listing.
4. Compliance. If the part is flagged off-road only or has a CARB EO number, say so plainly. The store ships to all 50 states: never write "does not ship to" copy.
5. Price never appears in the copy (no dollar amounts, no "affordable", no "cheap").
6. No first person (no I, we, our, my), no marketplace noise (eBay, Marketplace), no keyword stuffing, no filler, no emojis, no exclamation marks. Write like an experienced parts-counter specialist: plain, specific, useful. American English. Numbers as digits. Year ranges with an en dash: 2006\u20132013.
7. Unique wording: the page must read differently from every other part page. Do not reuse stock phrases.

WHAT TO WRITE
- summary: answer-first, 40 to 60 words: what the part is, which vehicles, the one thing a buyer needs.
- overview: 2 to 4 short paragraphs: what the part is and does, product line and brand context, what makes this version different (finish, size, generation), factory vs aftermarket, only as sourced.
- uses: 3 to 6 real situations it serves (replacement of a worn part, upgrade, restoration, track day...), each one line.
- keyFacts: label/value pairs that are TRUE: brand, part type, material, finish, position, included hardware, condition, part numbers the listing or notes give.
- fitmentNotes: generations, years, trims, what to check (VIN, trim, option codes), known variants. Empty string if there is nothing to say.
- installation: difficulty ("bolt-on", "moderate", "professional", or "unknown") and notes ONLY if a source or the listing states them; otherwise "unknown" and no notes.
- buyingGuide: 1 to 4 items on what to inspect, what is and is not included, used-part notes from the listing only.
- faqs: 5 to 8 real questions people type ("Will this fit my 2008 Z06?", "Is this OEM?", "Do I need a tune?"). Each answer 25 to 70 words, direct, standalone.
- seo: metaTitle at most 62 characters, leading with the part and fitment; metaDescription at most 158 characters; 3 to 10 keywords.
- linkTopics: guide/blog subjects and neighbouring part types a link could be built from.
- imageAlts: one per listing photo, in order, describing what a photo of this part would show without inventing details, at most 150 characters each, naming the part.
- sourceUrls: the exact URLs, chosen only from the allowed list, that support what you wrote.

Return only the JSON object.`;

const str = { type: "string" } as const;
const strs = { type: "array", items: str } as const;

export const WRITER_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "overview", "uses", "keyFacts", "fitmentNotes", "installation", "buyingGuide", "faqs", "seo", "linkTopics", "imageAlts", "sourceUrls"],
  properties: {
    summary: str,
    overview: strs,
    uses: strs,
    keyFacts: { type: "array", items: { type: "object", additionalProperties: false, required: ["label", "value"], properties: { label: str, value: str } } },
    fitmentNotes: str,
    installation: {
      type: "object",
      additionalProperties: false,
      required: ["difficulty", "notes", "toolsAndHardware"],
      properties: { difficulty: { type: "string", enum: ["bolt-on", "moderate", "professional", "unknown"] }, notes: strs, toolsAndHardware: strs },
    },
    buyingGuide: strs,
    faqs: { type: "array", items: { type: "object", additionalProperties: false, required: ["question", "answer"], properties: { question: str, answer: str } } },
    seo: { type: "object", additionalProperties: false, required: ["metaTitle", "metaDescription", "keywords"], properties: { metaTitle: str, metaDescription: str, keywords: strs } },
    linkTopics: strs,
    imageAlts: strs,
    sourceUrls: strs,
  },
} as const;

type Written = {
  summary: string; overview: string[]; uses: string[]; keyFacts: { label: string; value: string }[]; fitmentNotes: string;
  installation: { difficulty: string; notes: string[]; toolsAndHardware: string[] }; buyingGuide: string[];
  faqs: { question: string; answer: string }[]; seo: { metaTitle: string; metaDescription: string; keywords: string[] };
  linkTopics: string[]; imageAlts: string[]; sourceUrls: string[];
};

/** Map the model's flat output onto the PartContent shape. Pure. The gate validates the result. */
export function assemble(w: Written, research: Research, part: PartInput, now = new Date()): unknown {
  const byUrl = new Map(research.sources.map((s) => [s.url, s]));
  const t = (s: string) => s.trim();
  const sources = [...new Set(w.sourceUrls)].map((u) => byUrl.get(u)).filter((s): s is NonNullable<typeof s> => !!s);
  const diff = ["bolt-on", "moderate", "professional"].includes(w.installation?.difficulty) ? w.installation.difficulty : undefined;
  const instNotes = (w.installation?.notes ?? []).map(t).filter(Boolean);
  const tools = (w.installation?.toolsAndHardware ?? []).map(t).filter(Boolean);
  return {
    version: 1,
    summary: t(w.summary),
    overview: w.overview.map(t).filter(Boolean),
    uses: w.uses.map(t).filter(Boolean),
    keyFacts: w.keyFacts.map((k) => ({ label: t(k.label), value: t(k.value) })).filter((k) => k.label && k.value).slice(0, 14),
    ...(t(w.fitmentNotes ?? "") ? { fitmentNotes: t(w.fitmentNotes) } : {}),
    ...(instNotes.length ? { installation: { ...(diff ? { difficulty: diff } : {}), notes: instNotes, ...(tools.length ? { toolsAndHardware: tools } : {}) } } : {}),
    ...(w.buyingGuide?.length ? { buyingGuide: w.buyingGuide.map(t).filter(Boolean).slice(0, 4) } : {}),
    faqs: w.faqs.map((f) => ({ question: t(f.question), answer: t(f.answer) })).filter((f) => f.question && f.answer),
    seo: { metaTitle: t(w.seo.metaTitle), metaDescription: t(w.seo.metaDescription), keywords: w.seo.keywords.map(t).filter(Boolean).slice(0, 12) },
    ...(w.linkTopics?.length ? { linkTopics: w.linkTopics.map(t).filter(Boolean).slice(0, 10) } : {}),
    ...(w.imageAlts?.length && part.imageCount ? { imageAlts: w.imageAlts.map(t).filter(Boolean).slice(0, Math.min(part.imageCount, 8)) } : {}),
    sources,
    generatedBy: "claude-research",
    generatedAt: now.toISOString(),
  };
}

/** Write the page. Null on refusal, truncation or unparseable output. Throws on transport errors. */
export async function writePart(
  client: LlmClient,
  part: PartInput,
  research: Research,
  model: string,
  feedback?: string[],
  now = new Date(),
): Promise<unknown | null> {
  const fit = fitGroups(part.fitments);
  const brief = [
    "THE SELLER'S LISTING (base truth for this item):",
    listingBrief(part),
    "",
    fit.length
      ? `Fitment detail:\n${fit.map((g) => `- ${g.label}${g.trims.length ? `; trims ${g.trims.join(", ")}` : ""}${g.engines.length ? `; engines ${g.engines.join(", ")}` : ""}${g.notes.length ? `; notes ${g.notes.join(", ")}` : ""}`).join("\n")}`
      : "Fitment detail: none recorded",
    "",
    "RESEARCH NOTES from the web (each line names its source):",
    research.notes,
    "",
    "ALLOWED SOURCE URLS (return exact URLs in sourceUrls, only from this list):",
    ...research.sources.map((s) => `- ${s.label}: ${s.url}`),
    ...(feedback?.length
      ? ["", "Your previous draft was rejected by the quality gate for these reasons. Fix every one and keep everything else true:", ...feedback.map((p) => `- ${p}`)]
      : []),
  ].join("\n");

  const res = await client.messages.create({
    model,
    max_tokens: 8000,
    system: WRITER_SYSTEM,
    output_config: { format: { type: "json_schema", schema: WRITER_JSON_SCHEMA } },
    messages: [{ role: "user", content: brief }],
  });
  if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return null;
  const text = res.content.filter((b: any) => b?.type === "text").map((b: any) => b.text).join("");
  try {
    const w = JSON.parse(text) as Written;
    if (!w || typeof w !== "object" || !Array.isArray(w.faqs) || !w.seo) return null;
    return assemble(w, research, part, now);
  } catch {
    return null;
  }
}
