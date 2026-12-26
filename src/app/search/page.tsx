import type { Metadata } from "next";
import { CatalogBrowse } from "@/components/catalog/catalog-browse";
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
      description={q ? undefined : "Search by part name, category, brand or OEM part number."}
      crumbs={[{ label: "Home", href: "/" }, { label: "Search" }]}
      opts={optsFromSearchParams(sp)}
    />
  );
}
