/**
 * URL-safe slug from a free-text title.
 *
 * Steps:
 *   1. Normalize unicode and strip diacritics ("café" → "cafe").
 *   2. Lowercase.
 *   3. Replace anything that isn't [a-z0-9] with a hyphen.
 *   4. Collapse runs of hyphens, trim from both ends.
 *   5. Cap at 80 chars so URLs stay readable.
 */
export function slugify(input: string): string {
  if (!input) return "";
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/**
 * Append a short suffix if the slug already exists in the DB. Caller
 * passes a probe(slug) → Promise<boolean> that returns true when a row
 * already uses that slug. We try up to 5 random suffixes before giving
 * up — astronomically unlikely to fail in practice.
 */
export async function ensureUniqueSlug(
  base: string,
  exists: (slug: string) => Promise<boolean>,
): Promise<string> {
  let candidate = base;
  if (!(await exists(candidate))) return candidate;
  for (let i = 0; i < 5; i++) {
    const suffix = Math.random().toString(36).slice(2, 6);
    candidate = `${base}-${suffix}`;
    if (!(await exists(candidate))) return candidate;
  }
  throw new Error("Could not generate unique slug");
}
