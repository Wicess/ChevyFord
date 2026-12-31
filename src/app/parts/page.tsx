import type { Metadata } from "next";
import { CatalogBrowse } from "@/components/catalog/catalog-browse";
import { optsFromSearchParams } from "@/lib/catalog";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "All Parts — Chevrolet & Ford Performance & Restoration",
  description:
    "Browse road-tested Chevrolet and Ford parts — Corvette, Camaro, Silverado, Mustang, F-150 and more. Filter by category, condition and price. Verified fitment, ships to all 50 states.",
  path: "/parts",
});

type SP = Record<string, string | string[] | undefined>;

export default async function PartsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  return (
    <CatalogBrowse
      eyebrow="Shop"
      heading="All Parts"
      description="Every Chevrolet and Ford part in stock. Filter by category, condition or price, or search by name or OEM part number."
      crumbs={[{ label: "Home", href: "/" }, { label: "Parts" }]}
      opts={optsFromSearchParams(sp)}
      // Mobile-only: a centered animated torch "wave" that closes the masthead
      // and makes it feel alive. Hidden on md+ so desktop is unchanged. (The
      // centered/enlarged title + justified intro are handled by PageHeader.)
      headerAside={<span className="title-wave md:hidden" aria-hidden />}
    />
  );
}
