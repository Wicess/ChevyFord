import { fitGroups, cleanListingText } from "./input";
import type { LlmClient, PartInput, Research, Source } from "./types";

/**
 * RESEARCH: one Claude call with the web search tool looks the exact part up and returns
 * NOTES (facts, each followed by the URL it came from), never copy. Only addresses the
 * search tool actually returned count as sources: a URL the model names that no search
 * returned is dropped, and so is any note line that cites one. Structured output is a
 * separate second call (write.ts) because search answers carry citations.
 */

const MAX_CONTINUATIONS = 3;

export const RESEARCH_SYSTEM = `You research ONE specific automotive part on the web for a Chevrolet and Ford parts store that is about to write its product page. Search for the exact part: brand + product line + part number + vehicle generation. Prefer the maker's own site, GM and Ford parts catalogues, established retailers and long-standing enthusiast references.

Collect only facts a page can state as fact:
- what the part is, its position (front, rear, driver, passenger), finish, material, size and what hardware it includes, as the maker or catalogue states;
- the product line and brand context, and whether it is a factory (OE) or aftermarket design;
- generations, model years and trims it fits, known variants, how to confirm fit (VIN, option codes, trim), and any superseded or interchange part numbers a catalogue gives;
- installation difficulty and notes, only when a source states them;
- the questions buyers genuinely ask about this part.

Cross-check any number or compatibility claim against a second source. If sources disagree, say less and say they disagree. Never report horsepower, torque, mpg or dyno numbers unless the maker publishes them. Leave out prices, stock and anything about the seller.

The seller's own listing is given to you: it is the base truth for THIS item (condition, mileage, what is included). Never contradict it. If you cannot find this exact part, say so plainly; do not substitute a similar part.

Write short plain-text notes, one fact per line, each ending with the URL it came from in parentheses. No markdown headings.`;

export function listingBrief(part: PartInput): string {
  const fit = fitGroups(part.fitments).map((g) => g.label);
  const lines = [
    `Name: ${cleanListingText(part.name)}`,
    part.brand && `Brand: ${part.brand}`,
    part.category && `Category: ${part.category}`,
    `Condition: ${part.condition}`,
    part.mpn && `Manufacturer part number: ${part.mpn}`,
    part.oemPartNumber && `OEM part number: ${part.oemPartNumber}`,
    fit.length && `Recorded fitment: ${fit.join("; ")}`,
    part.offRoadOnly && "Flag: off-road only",
    part.carbEo && `CARB EO number: ${part.carbEo}`,
    part.shortDescription && `Short description: ${cleanListingText(part.shortDescription)}`,
    part.description && `Description: ${cleanListingText(part.description).slice(0, 1500)}`,
    part.specs ? `Specs: ${JSON.stringify(part.specs).slice(0, 800)}` : "",
    part.installNotes && `Install notes: ${cleanListingText(part.installNotes)}`,
    part.warranty && `Warranty: ${cleanListingText(part.warranty)}`,
    `Photos on listing: ${part.imageCount}`,
  ];
  return lines.filter(Boolean).join("\n");
}

/** Every URL the web search tool returned in these blocks. */
export function searchedSources(blocks: readonly any[]): Source[] {
  const out: Source[] = [];
  for (const block of blocks) {
    if (block?.type !== "web_search_tool_result" || !Array.isArray(block.content)) continue; // a failed search carries an error object
    for (const r of block.content) {
      if (r?.type === "web_search_result" && typeof r.url === "string" && /^https?:\/\//.test(r.url)) {
        let host = r.url;
        try { host = new URL(r.url).hostname; } catch { /* keep url */ }
        out.push({ label: String(r.title || host).slice(0, 160), url: r.url.slice(0, 500) });
      }
    }
  }
  return out;
}

const textOf = (blocks: readonly any[]) =>
  blocks.filter((b) => b?.type === "text").map((b) => b.text).join("").trim();

/** Keep only notes and sources the search really returned. Pure, so it is tested without a network. */
export function acceptResearch(notes: string, searched: readonly Source[]): Research | null {
  const byUrl = new Map<string, Source>();
  for (const s of searched) if (!byUrl.has(s.url)) byUrl.set(s.url, s);
  const lines = notes
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => (l.match(/https?:\/\/[^\s)]+/g) ?? []).every((u) => byUrl.has(u)));
  if (lines.length === 0 || byUrl.size === 0) return null;
  return { notes: lines.join("\n").slice(0, 12000), sources: [...byUrl.values()].slice(0, 10) };
}

/** Research this part on the web. Null when nothing reliable was found. Throws on transport errors (caller handles). */
export async function researchPart(client: LlmClient, part: PartInput, model: string): Promise<Research | null> {
  const messages: any[] = [{ role: "user", content: `The seller's listing:\n${listingBrief(part)}` }];
  const blocks: any[] = [];
  for (let turn = 0; turn <= MAX_CONTINUATIONS; turn++) {
    const res = await client.messages.create({
      model,
      max_tokens: 8000,
      system: RESEARCH_SYSTEM,
      tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 6 }],
      messages,
    });
    if (res.stop_reason === "refusal") return null;
    blocks.push(...res.content);
    // A long search can pause; send the turn back and the server resumes where it stopped.
    if (res.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: res.content });
  }
  return acceptResearch(textOf(blocks), searchedSources(blocks));
}
