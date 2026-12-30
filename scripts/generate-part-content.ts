/**
 * Batch runner for the automatic content engine. DRY RUN by default (research + write + gate,
 * nothing stored). Resumable: --missing skips parts that already have content.
 *   pnpm tsx --env-file=.env.local -r tsconfig-paths/register scripts/generate-part-content.ts \
 *     [--slug x] [--missing] [--limit N] [--concurrency 2] [--apply]
 * Without ANTHROPIC_API_KEY every part gets the template (also dry-run unless --apply).
 */
import { db } from "@/lib/db";
import { readPartContent } from "@/lib/part-content";
import { PART_INCLUDE, buildContent, generatePartContent, getClient, modelName, toInput } from "@/lib/part-content/index";

const arg = (n: string) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : undefined; };
const flag = (n: string) => process.argv.includes(`--${n}`);

async function main() {
  const apply = flag("apply");
  const limit = Number(arg("limit") ?? 0) || Infinity;
  const concurrency = Math.max(1, Number(arg("concurrency") ?? 2));
  const slug = arg("slug");
  const client = getClient();
  console.log(`${apply ? "APPLY" : "DRY RUN"} · model ${modelName()} · ${client ? "research on" : "no API key: template only"}`);

  const rows = await db.part.findMany({ where: slug ? { slug } : { active: true }, orderBy: { slug: "asc" }, include: PART_INCLUDE });
  const todo = rows
    .filter((r) => !flag("missing") || !readPartContent(r.content))
    .slice(0, limit);
  console.log(`${todo.length} part(s) of ${rows.length}`);

  const tally: Record<string, number> = {};
  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const row = todo[next++];
      let outcome: string;
      if (apply) {
        const r = await generatePartContent(row.id, { client, revalidate: false });
        outcome = r.status === "skipped" ? `skipped (${r.reason})` : r.status === "error" ? `error: ${r.message}` : r.status;
      } else {
        try {
          const b = await buildContent(toInput(row), { client, model: modelName(), log: (m) => console.log(`   ${m}`) });
          outcome = b.kind === "researched" ? `would store researched (${b.sources} sources)` : `would store template (${b.reason})`;
        } catch (e) { outcome = `error: ${(e as Error).message}`; }
      }
      const key = outcome.split(/[ (:]/)[0] + (outcome.startsWith("would") ? " " + outcome.split(" ")[2] : "");
      tally[key] = (tally[key] ?? 0) + 1;
      console.log(`${row.slug}: ${outcome}`);
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  console.log("\nsummary", tally);
  if (!apply) console.log("dry run: nothing written. Re-run with --apply.");
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
