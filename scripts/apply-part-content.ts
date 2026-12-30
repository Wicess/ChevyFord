/**
 * Apply agent-written content drafts. Each file is { "slug": "...", "content": <PartContent> }.
 *   pnpm tsx --env-file=.env.local -r tsconfig-paths/register scripts/apply-part-content.ts <dir|file> [partsDir] [--apply]
 * Re-validates with the engine's schema + gate (agent-research sources are not tied to a search
 * call, so they are checked for shape only). Files that fail are refused. DRY RUN by default.
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Prisma } from "@prisma/client";
import { gateContent } from "@/lib/part-content/gate";
import type { PartInput } from "@/lib/part-content/types";

const apply = process.argv.includes("--apply");
const pos = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const target = pos[0];
const partsDir = pos[1] ?? "content-work/parts";
if (!target) { console.error("usage: apply-part-content <dir|file> [partsDir] [--apply]"); process.exit(2); }

const files = statSync(target).isDirectory() ? readdirSync(target).filter((f) => f.endsWith(".json")).map((f) => join(target, f)) : [target];

async function main() {
  const { db } = await import("@/lib/db");
  let ok = 0, refused = 0;
  for (const file of files) {
    const problems: string[] = [];
    let slug = "";
    try {
      const raw = JSON.parse(readFileSync(file, "utf8"));
      slug = String(raw.slug ?? "");
      const pf = join(partsDir, `${slug}.json`);
      if (!slug) problems.push("no slug");
      else if (!existsSync(pf)) problems.push(`no exported part file ${pf}`);
      else {
        const exp = JSON.parse(readFileSync(pf, "utf8"));
        const part: PartInput = { id: "", categorySlug: null, ...exp, fitments: exp.fitments ?? [], imageCount: exp.imageCount ?? 0 };
        const g = gateContent(raw.content, part);
        if (!g.ok) problems.push(...g.problems);
        else if (apply) {
          const row = await db.part.findUnique({ where: { slug }, select: { id: true } });
          if (!row) problems.push("part not in database");
          else await db.part.update({ where: { id: row.id }, data: { content: g.content as unknown as Prisma.InputJsonValue, contentAt: new Date() } });
        }
      }
    } catch (e) { problems.push(`unreadable: ${(e as Error).message}`); }
    if (problems.length) { refused++; console.log(`✗ REFUSED ${slug || file}\n   ${problems.join("\n   ")}`); }
    else { ok++; console.log(`${apply ? "✓ applied" : "✓ would apply"} ${slug}`); }
  }
  console.log(`\n${ok} ok, ${refused} refused${apply ? "" : " (dry run; add --apply)"}`);
  process.exit(refused ? 1 : 0);
}
main();
