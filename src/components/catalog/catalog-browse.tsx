import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { listParts, getCategoriesWithCounts, type ListOpts } from "@/lib/catalog";
import { PartCard } from "./part-card";
import { CatalogToolbar, CatalogSidebar, CategoryChips } from "./catalog-controls";
import { Pagination } from "./pagination";
import { PageHeader } from "@/components/layout/page-header";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbSchema } from "@/lib/schema";

export type Crumb = { label: string; href?: string };

/**
 * Shared catalog listing surface — powers /parts, /parts/[make], make/model
 * hubs, category pages and search. Server component: resolves parts + facets,
 * renders the toolbar, sidebar filters, grid and pagination.
 */
export async function CatalogBrowse({
  eyebrow,
  heading,
  description,
  crumbs,
  opts,
  hideCategory,
  headerAside,
  hideToolbarSearch,
}: {
  eyebrow?: string;
  heading: string;
  description?: string;
  crumbs?: Crumb[];
  opts: ListOpts;
  hideCategory?: boolean;
  /** Right-column slot for the masthead (e.g. the search hero on /search). */
  headerAside?: React.ReactNode;
  /** Hide the toolbar's search field when a hero search owns the page. */
  hideToolbarSearch?: boolean;
}) {
  const [{ parts, total, page, totalPages }, categories] = await Promise.all([
    listParts(opts),
    getCategoriesWithCounts(),
  ]);

  return (
    <div className="container py-8 md:py-10">
      {crumbs && crumbs.length > 0 && (
        <JsonLd data={breadcrumbSchema(crumbs.map((c) => ({ name: c.label, path: c.href })))} />
      )}
      {crumbs && crumbs.length > 0 && (
        <nav className="mb-4 text-xs text-muted-foreground" aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5">
            {crumbs.map((c, i) => (
              <li key={i} className="flex items-center gap-1.5">
                {c.href ? (
                  <Link href={c.href} className="hover:text-foreground">
                    {c.label}
                  </Link>
                ) : (
                  <span className="text-foreground">{c.label}</span>
                )}
                {i < crumbs.length - 1 && <span>/</span>}
              </li>
            ))}
          </ol>
        </nav>
      )}

      <PageHeader
        eyebrow={eyebrow}
        title={heading}
        description={description}
        className="mb-7"
        aside={headerAside}
      />


      <CatalogToolbar
        total={total}
        categories={categories}
        hideCategory={hideCategory}
        hideSearch={hideToolbarSearch}
      />

      {!hideCategory && <CategoryChips categories={categories} />}

      <div className="flex gap-8">
        <CatalogSidebar categories={categories} hideCategory={hideCategory} />

        <div className="min-w-0 flex-1">
          {parts.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
              {parts.map((p, i) => (
                <PartCard key={p.id} part={p} priority={i < 4} />
              ))}
            </div>
          )}
          <Pagination page={page} totalPages={totalPages} />
        </div>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-20 text-center">
      <PackageSearch className="mb-3 h-10 w-10 text-muted-foreground" />
      <p className="font-medium">No parts match these filters</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Try clearing a filter or searching a different term. New inventory is added regularly.
      </p>
    </div>
  );
}
