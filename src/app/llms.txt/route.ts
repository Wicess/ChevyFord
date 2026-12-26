import { SITE, SITE_URL, CONTACT_EMAIL } from "@/lib/constants";

export const dynamic = "force-static";
export const revalidate = 86400;

/**
 * /llms.txt — a Markdown index for AI answer engines (an emerging, low-cost
 * convention). Points them at the canonical surfaces and states, in plain
 * terms, what the store is and the facts that matter for citation (ships 50
 * states, verified fitment, independent aftermarket seller).
 */
export function GET() {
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
- [Guides & resources](${SITE_URL}/blog): buyer's guides, fitment help and upgrade walkthroughs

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
