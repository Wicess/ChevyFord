import {
  CORVETTE_GENERATIONS,
  MUSTANG_GENERATIONS,
  CHEVY_MODELS,
  FORD_MODELS,
  PART_CATEGORIES,
  PART_COLLECTIONS,
} from "@/lib/constants";
import { slugify } from "@/lib/utils";

/**
 * Auto internal-link mesh — the single biggest ranking lever for this catalog.
 * Turns the first mention of a known entity (generation, model, category) in
 * body copy into a link to its hub, so guides, product pages and vehicle hubs
 * all cross-link without hand-maintained anchors.
 *
 * Pure + client-safe (no db). Conservative by design: it links each term at
 * most ONCE per document, never inside an existing <a>, never inside a heading,
 * and matches whole words only — so copy never turns into a wall of links.
 */
type LinkRule = { term: string; href: string };

function buildRules(): LinkRule[] {
  const rules: LinkRule[] = [];

  // Generation codes/labels → generation hubs.
  for (const g of CORVETTE_GENERATIONS) {
    rules.push({ term: `${g.code} Corvette`, href: `/corvette/${g.code.toLowerCase()}` });
    rules.push({ term: g.code, href: `/corvette/${g.code.toLowerCase()}` });
  }
  for (const g of MUSTANG_GENERATIONS) {
    rules.push({ term: `${g.code} Mustang`, href: `/mustang/${slugify(g.code)}` });
  }
  rules.push({ term: "Fox-body", href: "/mustang/fox-body" });
  rules.push({ term: "Fox body", href: "/mustang/fox-body" });

  // Models → model hubs.
  // Corvette is the marque page itself; other Chevy models keep a model hub.
  for (const m of CHEVY_MODELS) rules.push({ term: m, href: m === "Corvette" ? "/parts/corvette" : `/parts/corvette/${slugify(m)}` });
  for (const m of FORD_MODELS) rules.push({ term: m, href: `/parts/ford/${slugify(m)}` });

  // Marque landings.
  rules.push({ term: "Corvette", href: "/corvette" });
  rules.push({ term: "Mustang", href: "/mustang" });

  // Categories + collections → category hubs.
  for (const c of [...PART_CATEGORIES, ...PART_COLLECTIONS]) {
    rules.push({ term: c, href: `/parts/${slugify(c)}` });
  }

  // Longest terms first so "C7 Corvette" wins over "Corvette"/"C7".
  return rules.sort((a, b) => b.term.length - a.term.length);
}

const RULES = buildRules();

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Link known entities inside an HTML string. Splits on tags so matches only
 * happen in text nodes, tracks anchor + heading depth to skip those, and links
 * each term and each href only once.
 */
export function linkEntities(html: string, opts?: { skipHrefs?: string[] }): string {
  if (!html) return html;
  const skip = new Set(opts?.skipHrefs ?? []);
  const usedTerms = new Set<string>();
  const usedHrefs = new Set<string>(skip);

  const parts = html.split(/(<[^>]+>)/g);
  let anchorDepth = 0;
  let headingDepth = 0;

  for (let i = 0; i < parts.length; i++) {
    const tok = parts[i];
    if (tok.startsWith("<")) {
      const tag = tok.toLowerCase();
      if (/^<a[\s>]/.test(tag)) anchorDepth++;
      else if (/^<\/a>/.test(tag)) anchorDepth = Math.max(0, anchorDepth - 1);
      else if (/^<h[1-6][\s>]/.test(tag)) headingDepth++;
      else if (/^<\/h[1-6]>/.test(tag)) headingDepth = Math.max(0, headingDepth - 1);
      continue;
    }
    if (anchorDepth > 0 || headingDepth > 0 || !tok.trim()) continue;

    let text = tok;
    for (const rule of RULES) {
      if (usedTerms.has(rule.term) || usedHrefs.has(rule.href)) continue;
      const re = new RegExp(`\\b(${escapeRe(rule.term)})\\b`);
      if (re.test(text)) {
        text = text.replace(
          re,
          `<a href="${rule.href}" class="font-medium text-primary underline-offset-2 hover:underline">$1</a>`,
        );
        usedTerms.add(rule.term);
        usedHrefs.add(rule.href);
      }
    }
    parts[i] = text;
  }

  return parts.join("");
}
