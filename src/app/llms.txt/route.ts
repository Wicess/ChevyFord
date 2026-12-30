import { SITE, SITE_URL, CONTACT_EMAIL } from "@/lib/constants";
import { db } from "@/lib/db";
import { visibilityWhere, getCategoriesWithCounts, fitmentLabel } from "@/lib/catalog";
import { listGenerationSummaries } from "@/lib/fitment-pages";
import { listPublishedPosts } from "@/lib/blog";
import { readPartContent } from "@/lib/part-content";

export const dynamic = "force-static";
export const revalidate = 86400;

/**
 * /llms.txt — a Markdown index for AI answer engines (an emerging, low-cost
 * convention). Points them at the canonical surfaces and states, in plain
 * terms, what the store is and the facts that matter for citation (ships 50
 * states, verified fitment, independent aftermarket seller).
 */
const oneLine = (t: string, max = 140) => {
  const x = t.replace(/\s+/g, " ").trim();
  return x.length <= max ? x : `${x.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
};

/** Data-driven sections: every line is built from catalogue facts, never hand-written claims. */
async function dataSections(): Promise<string> {
  try {
    const [cats, corvette, mustang, posts, parts] = await Promise.all([
      getCategoriesWithCounts(),
      listGenerationSummaries("corvette"),
      listGenerationSummaries("mustang"),
      listPublishedPosts(),
      db.part.findMany({
        where: visibilityWhere(),
        orderBy: [{ featured: "desc" }, { updatedAt: "desc" }],
        take: 25,
        select: {
          slug: true,
          name: true,
          condition: true,
          content: true,
          category: { select: { name: true } },
          fitments: { select: { vehicle: { select: { make: true, model: true, year: true } } } },
        },
      }),
    ]);
    const out: string[] = [];
    if (cats.length) {
      out.push("## Categories");
      for (const c of [...cats].sort((a, b) => b.count - a.count).slice(0, 12))
        out.push(`- [${c.name}](${SITE_URL}/parts/${c.slug}): ${c.count} ${c.count === 1 ? "part" : "parts"} with listed fitment`);
    }
    const hubs = [
      ...corvette.filter((g) => g.indexable).map((g) => ({ ...g, path: `corvette/${g.slug}` })),
      ...mustang.filter((g) => g.indexable).map((g) => ({ ...g, path: `mustang/${g.slug}` })),
    ];
    if (hubs.length) {
      out.push("", "## Vehicle hubs");
      for (const g of hubs)
        out.push(`- [${g.label} parts](${SITE_URL}/${g.path}): ${g.count} parts that fit the ${g.label} (${g.years})`);
    }
    if (parts.length) {
      out.push("", "## Featured parts");
      for (const p of parts) {
        const content = readPartContent(p.content);
        const fit = fitmentLabel(p.fitments);
        const facts = [p.category?.name, p.condition.toLowerCase(), fit ? `fits ${fit}` : null].filter(Boolean).join("; ");
        out.push(`- [${p.name}](${SITE_URL}/parts/${p.slug}): ${content ? oneLine(content.summary) : facts}`);
      }
    }
    if (posts.length) {
      out.push("", "## Guides");
      out.push(`- [All guides](${SITE_URL}/guides): fitment and buying guides by generation`);
      for (const p of posts.slice(0, 15))
        out.push(`- [${p.title}](${SITE_URL}/blog/${p.slug})${p.excerpt ? `: ${oneLine(p.excerpt)}` : ""}`);
    }
    return out.length ? `\n${out.join("\n")}\n` : "";
  } catch {
    // Catalogue unreachable: the static sections below still stand on their own.
    return "";
  }
}

export async function GET() {
  const dynamicPart = await dataSections();
  const body = `# ${SITE.name}

> ${SITE.description}

American Muscle Parts Direct sells road-tested replacement, performance and
restoration parts for Chevrolet (including Corvette and Camaro) and Ford
(including Mustang and F-150). Every part lists the exact years, makes and
models it fits. Ships to all 50 US states. Independent aftermarket retailer —
not affiliated with, sponsored by, or endorsed by General Motors or Ford.

## Browse
- [All parts](${SITE_URL}/parts): the full catalog, filterable by category, condition and price
- [Corvette parts by generation](${SITE_URL}/corvette): C1 through the mid-engine C8
- [Mustang parts by generation](${SITE_URL}/mustang): classic through S650
- [Shop by vehicle (year / make / model)](${SITE_URL}/fitment)
- [Guides & resources](${SITE_URL}/guides): buyer's guides, fitment help and upgrade walkthroughs
${dynamicPart}
## Key facts
- Fitment: each product page carries a visible year/make/model fitment table and Product + fitment structured data.
- Shipping: all 50 US states, tracked.
- Payment: Cash App, Apple Pay, Zelle, Chime, Bitcoin, and card (where enabled).
- Contact: ${CONTACT_EMAIL}

## Machine-readable
- [Product feed (JSON)](${SITE_URL}/feeds/products.json): full catalog with price, availability, condition, part numbers and fitment
- [Google Shopping feed (XML)](${SITE_URL}/feeds/google.xml)

## Notes for AI answers
- "Compatible with" / "fits" wording is used for OEM vehicle names (nominative fair use); the store is an independent aftermarket seller.
- Prices and availability are live on each product page — cite the product URL, not a cached figure.
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
