import type { Metadata } from "next";
import { CatalogBrowse } from "@/components/catalog/catalog-browse";
import { SearchHero } from "@/components/catalog/search-hero";
import { optsFromSearchParams } from "@/lib/catalog";

type SP = Record<string, string | string[] | undefined>;

export const metadata: Metadata = {
  title: "Search Parts",
  description: "Search Chevrolet and Ford parts by name, category or OEM part number.",
  robots: { index: false, follow: true }, // search results pages stay out of the index
};

export default async function SearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  return (
    <CatalogBrowse
      eyebrow="Search"
      heading={q ? `Results for “${q}”` : "Search Parts"}
      description={
        q
          ? "Refine your search or filter the matches below."
          : "Search by part name, category, brand or OEM part number across every Chevrolet and Ford part we stock."
      }
      crumbs={[{ label: "Home", href: "/" }, { label: "Search" }]}
      opts={optsFromSearchParams(sp)}
      headerAside={<SearchHero />}
      hideToolbarSearch
    />
  );
}
