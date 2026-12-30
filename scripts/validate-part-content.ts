/**
 * Validate researched part content files (docs/PART-CONTENT.md).
 *   pnpm tsx scripts/validate-part-content.ts <file.json | dir> [partsDir]
 * Each file is { "slug": "...", "content": <PartContent> }. Exit 1 on any failure.
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { partContentSchema, unsupportedClaims, wordCount } from "../src/lib/part-content";

const target = process.argv[2];
const partsDir = process.argv[3] ?? "content-work/parts";
if (!target) { console.error("usage: validate-part-content <file|dir> [partsDir]"); process.exit(2); }

const files = statSync(target).isDirectory()
  ? readdirSync(target).filter((f) => f.endsWith(".json")).map((f) => join(target, f))
  : [target];

let bad = 0;
const seenParagraphs = new Map<string, string>();
for (const file of files) {
  const problems: string[] = [];
  let slug = "";
  try {
    const raw = JSON.parse(readFileSync(file, "utf8"));
    slug = raw.slug;
    const parsed = partContentSchema.safeParse(raw.content);
    if (!parsed.success) {
      for (const i of parsed.error.issues.slice(0, 6)) problems.push(`schema: ${i.path.join(".")} ${i.message}`);
    } else {
      const c = parsed.data;
      let listing = "";
      const pf = join(partsDir, `${slug}.json`);
      if (existsSync(pf)) listing = readFileSync(pf, "utf8");
      else problems.push(`no exported part file for slug ${slug}`);
      const sw = wordCount(c.summary);
      if (sw < 35 || sw > 70) problems.push(`summary is ${sw} words (want 40-60)`);
      for (const f of c.faqs) {
        const n = wordCount(f.answer);
        if (n < 18 || n > 90) problems.push(`faq "${f.question.slice(0, 40)}" answer is ${n} words (want 25-70)`);
      }
      for (const m of unsupportedClaims(c, listing)) problems.push(`unsupported claim: "${m}"`);
      if (c.sources.length === 0 && c.generatedBy !== "template") problems.push("no sources");
      for (const p of [...c.overview, ...(c.buyingGuide ?? [])]) {
        const key = p.slice(0, 80).toLowerCase();
        const prev = seenParagraphs.get(key);
        if (prev && prev !== slug) problems.push(`paragraph duplicated from ${prev}: "${key.slice(0, 40)}…"`);
        seenParagraphs.set(key, slug);
      }
      if (/\$\s?\d/.test(JSON.stringify([c.summary, c.overview, c.faqs]))) problems.push("price in copy");
    }
  } catch (e) {
    problems.push(`unreadable: ${(e as Error).message}`);
  }
  if (problems.length) { bad++; console.log(`✗ ${slug || file}\n   ${problems.join("\n   ")}`); }
  else console.log(`✓ ${slug}`);
}
console.log(`\n${files.length - bad}/${files.length} valid`);
process.exit(bad ? 1 : 0);
