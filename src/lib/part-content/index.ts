import Anthropic from "@anthropic-ai/sdk";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { readPartContent, type PartContent } from "@/lib/part-content";
import { gateContent } from "./gate";
import { researchPart } from "./research";
import { templateContent } from "./template";
import type { GenerationStatus, LlmClient, PartInput } from "./types";
import { writePart } from "./write";

/**
 * THE AUTOMATIC CONTENT ENGINE. research (web search) -> write (structured) -> gate ->
 * (one retry with the problems fed back) -> deterministic template fallback -> store.
 *
 * Server-only by nature (db + API key). Not marked with the `server-only` package so the
 * batch scripts can import it under tsx; never import it from a client component.
 *
 * Policy (what may overwrite what), automatic runs:
 *   none / template / claude-research  -> may be replaced by a new researched page
 *   template                           -> the only thing a template may replace is nothing or a template
 *   owner / agent-research             -> never replaced automatically; `force` replaces anything
 * A failed research run never degrades existing researched/owner/agent content.
 * Never throws: failures are logged and returned as a status.
 */

export const DEFAULT_MODEL = "claude-sonnet-5-6";
export const modelName = () => env.PART_CONTENT_MODEL || DEFAULT_MODEL;
export const contentEngineConfigured = () => Boolean(env.ANTHROPIC_API_KEY);

export function getClient(): LlmClient | null {
  if (!env.ANTHROPIC_API_KEY) return null;
  return new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 180_000, maxRetries: 1 }) as unknown as LlmClient;
}

export type BuildResult =
  | { kind: "researched"; content: PartContent; sources: number; retried: boolean }
  | { kind: "template"; content: PartContent; reason: string };

/**
 * Pure orchestration (no database): used by generatePartContent and by the tests with a
 * fake client. Always returns content: researched if it passed the gate, else the template.
 */
export async function buildContent(
  part: PartInput,
  opts: { client: LlmClient | null; model?: string; now?: Date; log?: (m: string) => void },
): Promise<BuildResult> {
  const log = opts.log ?? (() => {});
  const fallback = (reason: string): BuildResult => {
    const t = templateContent(part, opts.now);
    const g = gateContent(t, part);
    // The template is built to pass; if it ever does not, that is a bug worth surfacing, not shipping.
    if (!g.ok) throw new Error(`template failed its own gate for ${part.slug}: ${g.problems.join("; ")}`);
    return { kind: "template", content: g.content, reason };
  };
  if (!opts.client) return fallback("no ANTHROPIC_API_KEY");
  const model = opts.model ?? DEFAULT_MODEL;

  const research = await researchPart(opts.client, part, model).catch((e) => {
    log(`research failed for ${part.slug}: ${(e as Error).message}`);
    return null;
  });
  if (!research) return fallback("research found nothing reliable");

  const gateOpts = { allowedSourceUrls: research.sources.map((s) => s.url), evidence: research.notes };
  let problems: string[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    let raw: unknown | null;
    try {
      raw = await writePart(opts.client, part, research, model, attempt ? problems : undefined, opts.now);
    } catch (e) {
      log(`write failed for ${part.slug}: ${(e as Error).message}`);
      return fallback("writer call failed");
    }
    if (!raw) { problems = ["the previous reply was empty, refused, truncated, or not valid JSON for the schema"]; continue; }
    const g = gateContent(raw, part, gateOpts);
    if (g.ok) return { kind: "researched", content: g.content, sources: g.content.sources.length, retried: attempt > 0 };
    problems = g.problems;
    log(`gate rejected ${part.slug} (attempt ${attempt + 1}): ${problems.join(" | ")}`);
  }
  return fallback(`gate rejected twice: ${problems.slice(0, 3).join(" | ")}`);
}

const inFlight = new Set<string>();

type PartRow = Prisma.PartGetPayload<{ include: { category: true; images: true; fitments: { include: { vehicle: true } } } }>;

export function toInput(p: PartRow): PartInput {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    mpn: p.mpn,
    oemPartNumber: p.oemPartNumber,
    condition: p.condition,
    category: p.category?.name ?? null,
    categorySlug: p.category?.slug ?? null,
    offRoadOnly: p.offRoadOnly,
    carbEo: p.carbEo,
    shortDescription: p.shortDescription,
    description: p.description,
    specs: p.specs,
    installNotes: p.installNotes,
    warranty: p.warranty,
    imageCount: p.images.length,
    fitments: p.fitments.map((f) => ({
      make: f.vehicle.make, model: f.vehicle.model, year: f.vehicle.year,
      generation: f.vehicle.generation, trim: f.vehicle.trim, engine: f.vehicle.engine, notes: f.notes,
    })),
  };
}

export const PART_INCLUDE = { category: true, images: { orderBy: { position: "asc" } }, fitments: { include: { vehicle: true } } } as const;

async function reportFailure(title: string, message: string): Promise<void> {
  console.error(`[part-content] ${title}: ${message}`);
  try {
    // Dynamic: alerts.ts is server-only and unavailable under the batch scripts; best-effort either way.
    const { alertOwner } = await import("@/lib/alerts");
    await alertOwner({ title, message, tags: ["warning"], priority: 3 });
  } catch { /* logged above */ }
}

async function revalidateFor(part: PartInput, row: PartRow): Promise<void> {
  try {
    const { revalidatePath, revalidateTag } = await import("next/cache");
    const { PARTS_TAG, partTag } = await import("@/lib/catalog");
    revalidateTag(PARTS_TAG);
    revalidateTag(partTag(part.slug));
    revalidatePath(`/parts/${part.slug}`);
    revalidatePath("/parts");
    if (part.categorySlug) revalidatePath(`/parts/${part.categorySlug}`);
    const { vehicleHref } = await import("@/lib/vehicles");
    const hubs = new Set<string>();
    for (const f of row.fitments) hubs.add(vehicleHref({ make: f.vehicle.make, model: f.vehicle.model, year: f.vehicle.year } as Parameters<typeof vehicleHref>[0]));
    for (const h of hubs) revalidatePath(h);
  } catch {
    /* outside a Next request (batch script): the catalog cache expires on its own TTL */
  }
}

/**
 * Generate and store content for one part. `force` also replaces owner / agent content and
 * bypasses the "kept existing" rule for failed runs only in the sense of allowing a template
 * over a template; it never stores a template over researched/owner content.
 */
export async function generatePartContent(
  partId: string,
  opts: { force?: boolean; client?: LlmClient | null; revalidate?: boolean } = {},
): Promise<GenerationStatus> {
  if (inFlight.has(partId)) return { status: "skipped", reason: "in-flight" };
  inFlight.add(partId);
  try {
    const row = await db.part.findUnique({ where: { id: partId }, include: PART_INCLUDE });
    if (!row) return { status: "not-found" };
    const existing = readPartContent(row.content);
    const by = existing?.generatedBy;
    if (!opts.force && (by === "owner" || by === "agent-research")) return { status: "skipped", reason: "owner-content" };

    const part = toInput(row);
    const client = opts.client === undefined ? getClient() : opts.client;
    const built = await buildContent(part, { client, model: modelName(), log: (m) => console.warn(`[part-content] ${m}`) });

    // A template never replaces better content, and never stands in for a missing key on a part that has researched copy.
    if (built.kind === "template" && existing && by !== "template") return { status: "skipped", reason: "kept-existing" };

    // Thin templated pages at scale are a Bing abuse signal: a template is stored only when
    // PART_CONTENT_STORE_TEMPLATE=1. By default a part without researched copy keeps its plain listing page.
    if (built.kind === "template" && process.env.PART_CONTENT_STORE_TEMPLATE !== "1") {
      return { status: "skipped", reason: "template-not-published" };
    }

    await db.part.update({
      where: { id: partId },
      data: { content: built.content as unknown as Prisma.InputJsonValue, contentAt: new Date() },
    });
    if (opts.revalidate !== false) await revalidateFor(part, row);
    return built.kind === "researched"
      ? { status: "researched", sources: built.sources, retried: built.retried }
      : { status: "template", reason: built.reason };
  } catch (e) {
    const message = (e as Error).message ?? String(e);
    await reportFailure("Part content generation failed", `${partId}: ${message}`);
    return { status: "error", message };
  } finally {
    inFlight.delete(partId);
  }
}

/** Store owner-edited content (summary / FAQs). Marks generatedBy "owner" so automation leaves it alone. */
export async function saveOwnerContent(partId: string, edit: { summary: string; faqs: { question: string; answer: string }[] }): Promise<{ ok: true } | { ok: false; message: string }> {
  const row = await db.part.findUnique({ where: { id: partId }, include: PART_INCLUDE });
  if (!row) return { ok: false, message: "Part not found" };
  const part = toInput(row);
  const base = readPartContent(row.content) ?? templateContent(part);
  const next = { ...base, summary: edit.summary.trim(), faqs: edit.faqs, generatedBy: "owner" as const, generatedAt: new Date().toISOString() };
  // Owner text keeps the hard rules (claims, affiliation, price, compliance) but not the length bands.
  const g = gateContent(next, part, { owner: true });
  if (!g.ok) return { ok: false, message: g.problems.slice(0, 3).join("; ") };
  const parsed = { data: g.content };
  await db.part.update({ where: { id: partId }, data: { content: parsed.data as unknown as Prisma.InputJsonValue, contentAt: new Date() } });
  await revalidateFor(part, row);
  return { ok: true };
}
