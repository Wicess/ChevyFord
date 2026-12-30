import { z } from "zod";

/**
 * The researched page content for one part: the single contract shared by the writer
 * (automatic and manual), the product page, the structured data and the admin.
 *
 * Stored on `Part.content` (Json). Everything here is OPTIONAL at the page level: a part
 * with no content renders from its plain fields, and nothing below may be invented.
 *
 * Rules every writer follows (see docs/PART-CONTENT.md):
 *  - A claim is either on the seller's own listing, or on a source in `sources`.
 *  - No horsepower/torque/mpg numbers, no "guaranteed", no "best", no endorsements, unless
 *    the maker publishes the number and it is cited.
 *  - Nominative fair use only: "Fits / Compatible with the C6 Corvette". Never "official".
 *  - A used or one-off part is described from the listing's facts, never "like new" unless said.
 */

const text = (max: number) => z.string().trim().min(1).max(max);

export const partContentSchema = z.object({
  version: z.literal(1),

  /** Answer-first block: 40 to 60 words, quotable on its own out of context. */
  summary: text(420),

  /** What the part is, in 2 to 4 short paragraphs. */
  overview: z.array(text(900)).min(1).max(5),

  /** What it is used for: the jobs, vehicles and situations it fits. 3 to 8 items. */
  uses: z.array(text(260)).min(2).max(8),

  /** Verified facts only: brand, material, finish, size, position, included hardware. */
  keyFacts: z.array(z.object({ label: text(60), value: text(200) })).max(14),

  /** Generation / year / trim guidance and how to confirm fit. */
  fitmentNotes: text(900).optional(),

  /** Only what a source or the listing states. */
  installation: z
    .object({
      difficulty: z.enum(["bolt-on", "moderate", "professional"]).optional(),
      notes: z.array(text(300)).max(8),
      toolsAndHardware: z.array(text(120)).max(10).optional(),
    })
    .optional(),

  /** What to check before buying / condition notes (used parts: from the listing only). */
  buyingGuide: z.array(text(700)).max(4).optional(),

  /** 5 to 8 real questions a buyer types, each answered in 25 to 70 words. */
  faqs: z.array(z.object({ question: text(200), answer: text(700) })).min(4).max(10),

  seo: z.object({
    metaTitle: text(62),
    metaDescription: text(158),
    keywords: z.array(text(80)).min(3).max(12),
  }),

  /** Topics a link can be built from: guide/blog subjects and part types that relate. */
  linkTopics: z.array(text(80)).max(10).optional(),

  /** Alt text per image, in order. Describes what the photo shows. */
  imageAlts: z.array(text(180)).max(8).optional(),

  /** Pages the facts came from. Only addresses actually opened or returned by a search. */
  sources: z.array(z.object({ label: text(160), url: z.string().url().max(500) })).max(10),

  generatedBy: z.enum(["claude-research", "agent-research", "template", "owner"]),
  generatedAt: z.string().max(40),
});

export type PartContent = z.infer<typeof partContentSchema>;

/** Parse stored JSON; a broken or missing value is simply "no content", never an error. */
export function readPartContent(value: unknown): PartContent | null {
  const parsed = partContentSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/**
 * Claims no page may carry unless a maker publishes them (and they are in `sources`).
 * Used by the writer's gate and the apply script. Returns the offending matches.
 */
const UNSUPPORTED: RegExp[] = [
  /\b\d{2,4}\s?(?:hp|horsepower|whp|bhp|lb-?ft|ft-?lbs?)\b/i,
  /\b(?:\+|adds?|gains?)\s?\d+\s?(?:hp|horsepower|mpg)\b/i,
  /\bguarantee[sd]?\b/i,
  /\b(?:best|#1|number one|unbeatable|perfect)\b/i,
  /\b(?:official|authorized|authorised|endorsed|licensed)\b/i,
  /\b(?:genuine gm|genuine ford) (?:partner|dealer)\b/i,
  /\blike new\b/i,
];

export function unsupportedClaims(content: PartContent, listingText = ""): string[] {
  const hay = JSON.stringify([
    content.summary,
    content.overview,
    content.uses,
    content.keyFacts,
    content.fitmentNotes,
    content.installation,
    content.buyingGuide,
    content.faqs,
    content.seo,
  ]);
  const found: string[] = [];
  for (const re of UNSUPPORTED) {
    const m = hay.match(re);
    // A phrase the seller's own listing uses is the seller's claim to make.
    if (m && !new RegExp(m[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(listingText)) found.push(m[0]);
  }
  return found;
}

export function wordCount(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}
