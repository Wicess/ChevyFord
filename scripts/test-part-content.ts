/**
 * Hand test of the content engine with an injected fake client (no API key, no DB).
 *   pnpm tsx -r tsconfig-paths/register scripts/test-part-content.ts
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { buildContent } from "@/lib/part-content/index";
import { templateContent } from "@/lib/part-content/template";
import { gateContent } from "@/lib/part-content/gate";
import { acceptResearch } from "@/lib/part-content/research";
import type { LlmClient, PartInput } from "@/lib/part-content/types";

const dir = "content-work/parts";
const load = (f: string): PartInput => ({ id: "x", categorySlug: null, ...JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) });
const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
let failures = 0;
const check = (name: string, cond: boolean, extra = "") => { console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` — ${extra}` : ""}`); if (!cond) failures++; };

// 1. template + gate on every exported part; write 5 for the CLI validator
let tplOk = 0;
for (const f of files) { const p = load(f); if (gateContent(templateContent(p), p).ok) tplOk++; }
check("template passes gate for all exported parts", tplOk === files.length, `${tplOk}/${files.length}`);
mkdirSync("/tmp/claude-1000/s/740449160999/scratchpad/tpl", { recursive: true });
for (const f of files.slice(0, 5)) {
  const p = load(f);
  writeFileSync(`/tmp/claude-1000/s/740449160999/scratchpad/tpl/${f}`, JSON.stringify({ slug: p.slug, content: templateContent(p) }, null, 1));
}

// 2. fake client
const part = load("05-13-corvette-c6-headlights-great-condition.json");
const URL1 = "https://example.com/c6-headlights";
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ").replace(/\d/g, "x");
const good = (over: Record<string, unknown> = {}) => ({
  summary: "These used headlights are listed for the 2005-2013 Chevrolet Corvette C6. The seller describes them as in great condition and the photos show the actual units, so a buyer can judge wear before ordering. Check the year and trim against your car, then confirm the connector style.",
  overview: ["A pair of used headlight assemblies listed for the C6 Corvette generation, sold as shown in the photos.", "The C6 ran from 2005 through 2013 and uses an exposed-lamp front end, which is why the listing is tied to that generation."],
  uses: ["Replacing a cracked or hazed lens on a C6", "Restoring a C6 with a damaged front end"],
  keyFacts: [{ label: "Condition", value: "Used" }],
  fitmentNotes: "Listed for 2005-2013 Corvette C6. Confirm trim and year before ordering.",
  installation: { difficulty: "unknown", notes: [], toolsAndHardware: [] },
  buyingGuide: ["Check every photo for lens clouding, cracks and broken tabs before you order."],
  faqs: Array.from({ length: 5 }, (_, i) => ({ question: `Question number ${i + 1} about the headlights?`, answer: "The listing describes these as used headlights in great condition for the C6 Corvette. Compare the photos with your own lamps, check the year range, and contact the store if you want more detail first." })),
  seo: { metaTitle: "C6 Corvette Headlights 2005-2013, Used", metaDescription: "Used headlights listed for the 2005-2013 Chevrolet Corvette C6, sold as shown in the photos. Ships to all 50 states.", keywords: ["c6 corvette headlights", "used corvette headlights", "2005-2013 corvette"] },
  linkTopics: ["C6 Corvette lighting"],
  imageAlts: ["Used C6 Corvette headlight, photo 1"],
  sourceUrls: [URL1, "https://invented.example/never-searched"],
  ...over,
});
const searchRes = { content: [{ type: "web_search_tool_result", content: [{ type: "web_search_result", url: URL1, title: "C6 headlight reference" }] }, { type: "text", text: `C6 Corvette ran 2005 to 2013 (${URL1})\nInvented fact (https://invented.example/never-searched)` }], stop_reason: "end_turn" };
const reply = (o: unknown) => ({ content: [{ type: "text", text: JSON.stringify(o) }], stop_reason: "end_turn" });
const fake = (writes: unknown[], research: unknown = searchRes) => {
  let w = 0; const calls: any[] = [];
  const client: LlmClient = { messages: { async create(p: any) { calls.push(p); if (p.tools) return research as any; return (writes[Math.min(w++, writes.length - 1)] ?? reply(good())) as any; } } };
  return { client, calls };
};

(async () => {
  let r = await buildContent(part, { client: fake([reply(good())]).client });
  check("good response -> researched", r.kind === "researched");
  check("invented source URL dropped, real kept", r.kind === "researched" && r.content.sources.length === 1 && r.content.sources[0].url === URL1);
  check("generatedBy set by code", r.kind === "researched" && r.content.generatedBy === "claude-research");

  const f = fake([reply(good({ summary: "These are the best headlights, guaranteed." })), reply(good())]);
  r = await buildContent(part, { client: f.client });
  check("bad first draft -> retried with problems fed back", r.kind === "researched" && r.retried && JSON.stringify(f.calls.at(-1).messages).includes("rejected by the quality gate"));

  r = await buildContent(part, { client: fake([reply(good({ summary: "best." }))]).client });
  check("always-bad writer -> template fallback", r.kind === "template", r.kind === "template" ? r.reason.slice(0, 60) : "");

  r = await buildContent(part, { client: fake([{ content: [{ type: "text", text: "not json" }], stop_reason: "end_turn" }]).client });
  check("unparseable writer output -> template", r.kind === "template");

  r = await buildContent(part, { client: fake([reply(good())], { content: [{ type: "text", text: "nothing found" }], stop_reason: "end_turn" }).client });
  check("no search results -> template", r.kind === "template");

  r = await buildContent(part, { client: { messages: { create: async () => { throw new Error("boom"); } } } });
  check("client throws -> template, no throw", r.kind === "template");

  r = await buildContent(part, { client: null });
  check("no API key -> template", r.kind === "template");

  check("acceptResearch drops lines citing unreturned URLs", acceptResearch("a (https://x.test/1)\nb (https://y.test/2)", [{ label: "x", url: "https://x.test/1" }])?.notes === "a (https://x.test/1)");
  const priced = gateContent({ ...(templateContent(part) as any), summary: templateContent(part).summary + " Only $700." }, part);
  check("gate rejects price in copy", !priced.ok);
  console.log(failures ? `\n${failures} FAILED` : "\nall passed");
  process.exit(failures ? 1 : 0);
})();
