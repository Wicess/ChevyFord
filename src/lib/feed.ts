import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { visibilityWhere, PARTS_TAG } from "@/lib/catalog";
import { SITE_URL, SITE } from "@/lib/constants";

/**
 * Product-feed source. One query, shared by the Google Merchant Center Shopping
 * feed and the AI/agent JSON feed. Only visible (owner-approved) products are
 * ever fed — in production nothing is listed until the catalog is activated,
 * which is correct (never feed draft/unpriced items to Merchant Center).
 *
 * Fitment is deliberately NOT sent to Google here: Vehicle Ads exclude parts,
 * so fitment lives on-site (ACES/PIES model + visible tables + schema). The AI
 * feed does carry a compact fitment summary, since AI engines use it on-site.
 */
export type FeedProduct = {
  id: string;
  slug: string;
  link: string;
  title: string;
  description: string;
  priceUsd: string;
  availability: "in_stock" | "out_of_stock";
  condition: "new" | "refurbished" | "used";
  brand: string;
  mpn: string | null;
  gtin: string | null;
  oem: string | null;
  imageLink: string | null;
  additionalImages: string[];
  offRoadOnly: boolean;
  fitment: string[];
};

const GOOGLE_CONDITION: Record<string, FeedProduct["condition"]> = {
  NEW: "new",
  REMANUFACTURED: "refurbished",
  OEM: "used",
  USED: "used",
};

export async function getFeedProducts(): Promise<FeedProduct[]> {
  // Crawlers (Merchant Center, AI agents) refetch the feed on their own
  // schedule; cache it (30 min) so each hit doesn't wake Neon. Part edits bust
  // PARTS_TAG. Output is plain JSON (no Date), so caching is serialize-safe.
  return unstable_cache(getFeedProductsUncached, ["getFeedProducts"], {
    tags: [PARTS_TAG],
    revalidate: 1800,
  })();
}

async function getFeedProductsUncached(): Promise<FeedProduct[]> {
  const rows = await db.part.findMany({
    where: { ...visibilityWhere(), priceCents: { gt: 0 } },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      slug: true,
      name: true,
      shortDescription: true,
      description: true,
      priceCents: true,
      stock: true,
      condition: true,
      brand: true,
      mpn: true,
      gtin: true,
      oemPartNumber: true,
      offRoadOnly: true,
      images: { orderBy: { position: "asc" }, select: { url: true } },
      fitments: {
        select: { vehicle: { select: { make: true, model: true, year: true } } },
      },
    },
  });

  return rows.map((r) => {
    // Compact distinct "year make model" fitment summary for the AI feed.
    const fitSet = new Set<string>();
    for (const f of r.fitments) {
      fitSet.add(`${f.vehicle.year} ${f.vehicle.make} ${f.vehicle.model}`);
    }
    const desc = (r.shortDescription ?? stripHtml(r.description) ?? r.name).slice(0, 4000);
    return {
      id: r.slug,
      slug: r.slug,
      link: `${SITE_URL}/parts/${r.slug}`,
      title: r.name.slice(0, 150),
      description: desc,
      priceUsd: (r.priceCents / 100).toFixed(2),
      availability: r.stock > 0 ? "in_stock" : "out_of_stock",
      condition: GOOGLE_CONDITION[r.condition] ?? "used",
      brand: r.brand?.trim() || SITE.name,
      mpn: r.mpn?.trim() || null,
      gtin: r.gtin?.trim() || null,
      oem: r.oemPartNumber?.trim() || null,
      imageLink: r.images[0]?.url ?? null,
      additionalImages: r.images.slice(1, 11).map((i) => i.url),
      offRoadOnly: r.offRoadOnly,
      fitment: [...fitSet].slice(0, 40),
    };
  });
}

function stripHtml(s: string | null): string | null {
  if (!s) return null;
  return s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
