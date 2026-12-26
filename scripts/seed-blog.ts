/**
 * Seed cornerstone blog guides.
 *
 *   pnpm tsx --env-file=.env.local scripts/seed-blog.ts
 *
 * Idempotent: upserts by slug. Content is hand-authored HTML (the admin TipTap
 * editor lands in step 20); the internal-link mesh is applied at render time, so
 * the stored HTML stays plain. Each guide opens with a 40–60 word answer block
 * (the excerpt) for AEO, has scannable H2 sections, and ends with FAQs.
 *
 * These are the seed of the ongoing ~100-article content operation (run like a
 * publishing queue post-launch) — not the whole plan's content at once.
 */
import { db } from "@/lib/db";

type Guide = {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  tags: string[];
  heroImageAlt: string;
  html: string;
};

const GUIDES: Guide[] = [
  {
    slug: "c8-corvette-first-upgrades-worth-buying",
    title: "C8 Corvette Mods: The First Upgrades Worth Buying",
    metaTitle: "C8 Corvette Mods: Best First Upgrades",
    metaDescription:
      "The first C8 Corvette upgrades worth buying — protection, cooling, wheels and intake — and what actually adds value on a mid-engine Stingray or Z06.",
    excerpt:
      "The best first C8 Corvette upgrades are the practical ones: front-end paint protection, improved cooling for track days, lighter wheels, and a high-flow intake. Start with what protects the car and solves the mid-engine layout's real quirks before chasing power.",
    tags: ["corvette", "c8", "performance", "buying-guide"],
    heroImageAlt: "C8 Corvette parked, three-quarter front view",
    html: `
<p>The C8 Corvette changed the formula — the engine moved behind the seats — and the smartest early upgrades respect that. Before power adders, spend on the parts that protect the car, fix heat soak, and sharpen the way it drives.</p>
<h2>Protect the front end first</h2>
<p>The C8's low nose and wide rear catch everything. Paint protection film and a front splitter guard are the cheapest insurance you'll buy, and they hold resale value better than almost any performance part.</p>
<h2>Solve cooling before you chase power</h2>
<p>Track a C8 and heat is the limiter, not horsepower. Upgraded cooling and brake ducting let the LT2 (or the flat-plane LT6 in the Z06) keep making the power it already has, lap after lap. Good Brakes pads and fluid belong in this first round too.</p>
<h2>Lighter wheels, better rubber</h2>
<p>Dropping unsprung weight with lighter wheels does more for how a Corvette feels than most bolt-ons, and it lets you run a stickier tire for the way you actually drive.</p>
<h2>Then breathe</h2>
<p>A high-flow intake is the sensible first power step — modest gains, great sound, fully reversible. Save the big Exhaust and tuning decisions until you know how you use the car.</p>
<h2>FAQs</h2>
<h3>What's the best first mod for a C8 Corvette?</h3>
<p>Front-end protection (PPF and a splitter guard). It's inexpensive, prevents the most common damage on a low mid-engine car, and protects resale.</p>
<h3>Do C8 Corvettes need cooling upgrades?</h3>
<p>For street driving, no. For repeated track sessions, improved cooling and brake ducting are the highest-value upgrades because heat — not power — is what limits the car.</p>
<h3>Will these parts fit both the Stingray and the Z06?</h3>
<p>Many do, but always confirm fitment by year and trim on the product page — the Z06's wider body and different cooling can change what fits.</p>
`,
  },
  {
    slug: "fox-body-mustang-5-0-upgrades-where-to-start",
    title: "Fox-Body Mustang 5.0 Upgrades: Where to Start",
    metaTitle: "Fox-Body Mustang 5.0 Upgrades: Where to Start",
    metaDescription:
      "A sensible order for Fox-body Mustang 5.0 upgrades — gears, suspension, brakes, then bolt-ons — so each part builds on the last instead of fighting it.",
    excerpt:
      "Start a Fox-body Mustang 5.0 build with the foundation, not the headers: rear gears, subframe connectors and suspension, then brakes, then intake and exhaust. Doing it in that order makes the car faster, safer and more fun at every step.",
    tags: ["mustang", "fox-body", "performance", "buying-guide"],
    heroImageAlt: "Fox-body Mustang 5.0, side profile",
    html: `
<p>The Fox-body Mustang is light, cheap and endlessly tunable — which is exactly why people bolt on parts in the wrong order. Build the foundation first and every later part works better.</p>
<h2>Gears and traction before power</h2>
<p>A gear swap (often 3.73s) wakes a 5.0 up more than most intake-and-exhaust combos, and it costs less. Pair it with decent tires so the power you have actually reaches the ground.</p>
<h2>Stiffen the chassis</h2>
<p>These cars flex. Subframe connectors and a solid Suspension refresh turn a vague, squirmy Fox into something that hooks and tracks straight — essential before you add power.</p>
<h2>Upgrade the brakes</h2>
<p>Stock Fox Brakes were never meant for a modern, faster 5.0. Bigger rotors and better pads are a safety upgrade first and a performance one second.</p>
<h2>Then bolt-ons</h2>
<p>Now the classic intake, heads/cam and Exhaust work pays off, because the car can put it down and stop. Tune after every major airflow change.</p>
<h2>FAQs</h2>
<h3>What's the first upgrade for a Fox-body 5.0?</h3>
<p>Rear gears and tires. A 3.73 gear swap transforms acceleration for modest money and makes the whole car feel quicker than bolt-ons alone.</p>
<h3>Do I need subframe connectors?</h3>
<p>On a Fox-body, yes — the unibody flexes, and connectors plus a suspension refresh are what let the car use added power instead of twisting.</p>
<h3>Will Fox-body parts fit my SN95?</h3>
<p>Some do, many don't. The platforms differ, so confirm fitment by year and model on each product page before buying.</p>
`,
  },
  {
    slug: "how-to-read-auto-part-fitment-year-make-model",
    title: "How to Know a Part Fits: Reading Year/Make/Model Fitment",
    metaTitle: "How to Read Auto Part Fitment (Year/Make/Model)",
    metaDescription:
      "How to confirm an auto part fits your car using year, make, model, engine and trim — plus why OEM and MPN numbers are the surest check.",
    excerpt:
      "To know a part fits, match four things: year, make, model and — when it matters — engine and trim. A fitment table or an OEM/MPN part-number match is the surest confirmation. When any of those is unclear, check the number before you buy.",
    tags: ["fitment", "buying-guide", "how-to"],
    heroImageAlt: "Close-up of an auto part label with an OEM part number",
    html: `
<p>Buying the wrong part is almost always a fitment mistake, not a quality one. Here's how to be sure a part fits your car the first time.</p>
<h2>Start with year, make and model</h2>
<p>Every listing on this site is matched to the exact years, makes and models it fits. Find your vehicle and the catalog filters to parts that actually apply — whether you drive a Corvette, a Mustang, a Silverado or an F-150.</p>
<h2>Check engine and trim when it matters</h2>
<p>For brakes, suspension, cooling and drivetrain parts, the engine and trim can change the fit. A Z51 Corvette or a GT Mustang may take different hardware than the base car, so read the qualifier notes on the fitment table.</p>
<h2>Use the OEM or MPN number as the tie-breaker</h2>
<p>When a listing is ambiguous, the surest check is a part number. Match the OEM (factory) number or the manufacturer part number (MPN) to the one on the part you're replacing and there's no guesswork.</p>
<h2>When in doubt, ask</h2>
<p>If the fitment still isn't clear, contact us with your year, make, model and the number off the old part — we'd rather confirm than have you return a part.</p>
<h2>FAQs</h2>
<h3>How do I know if a part fits my car?</h3>
<p>Match year, make and model first, then engine and trim for drivetrain and brake parts. An OEM or MPN part-number match is the surest confirmation.</p>
<h3>What is the difference between an OEM number and an MPN?</h3>
<p>An OEM number is the automaker's factory part number; an MPN is the manufacturer's number for an aftermarket part. Either can confirm fitment when matched to the part you're replacing.</p>
<h3>Do you ship to my state?</h3>
<p>Yes — we ship to all 50 US states with tracking.</p>
`,
  },
];

async function main() {
  for (const g of GUIDES) {
    const data = {
      title: g.title,
      excerpt: g.excerpt,
      contentHtml: g.html.trim(),
      heroImageAlt: g.heroImageAlt,
      metaTitle: g.metaTitle,
      metaDescription: g.metaDescription,
      tags: g.tags,
      published: true,
    };
    await db.blogPost.upsert({
      where: { slug: g.slug },
      // publishedAt is set once on create and preserved on re-runs.
      create: { slug: g.slug, ...data, publishedAt: new Date() },
      update: data,
    });
    // eslint-disable-next-line no-console
    console.log(`✓ ${g.slug}`);
  }
  // eslint-disable-next-line no-console
  console.log(`\nSeeded ${GUIDES.length} cornerstone guides.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  });
