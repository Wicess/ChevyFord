import { getFeedProducts } from "@/lib/feed";
import { SITE, SITE_URL } from "@/lib/constants";

export const dynamic = "force-dynamic";

/**
 * AI / agent product feed — a flat, trivially parseable JSON catalog for AI
 * answer engines and autonomous buying agents (GEO). Unlike the Google feed it
 * DOES include a compact fitment summary, since AI engines use fitment on-site
 * to answer "will this fit my car?". Prices/availability are live.
 */
export async function GET() {
  const products = await getFeedProducts();
  const body = {
    store: SITE.name,
    url: SITE_URL,
    description: SITE.description,
    currency: "USD",
    shipsTo: "US (all 50 states)",
    generatedAt: new Date().toISOString(),
    count: products.length,
    products: products.map((p) => ({
      id: p.id,
      title: p.title,
      url: p.link,
      price: p.priceUsd,
      availability: p.availability,
      condition: p.condition,
      brand: p.brand,
      mpn: p.mpn,
      gtin: p.gtin,
      oemPartNumber: p.oem,
      image: p.imageLink,
      offRoadOnly: p.offRoadOnly,
      fits: p.fitment,
      description: p.description,
    })),
  };

  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
