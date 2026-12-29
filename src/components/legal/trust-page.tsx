import type { ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";

/** Shared shell for policy / about / legal pages: a constrained, readable
 *  column with editorial type. Content passed as children. */
export function TrustPage({
  title,
  intro,
  updated,
  eyebrow = "American Muscle Parts Direct",
  children,
}: {
  title: string;
  intro?: string;
  updated?: string;
  eyebrow?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <PageHeader eyebrow={eyebrow} title={title} description={intro} />
      {updated ? (
        <p className="mt-3 text-xs uppercase tracking-wider text-muted-foreground/70">
          Last updated {updated}
        </p>
      ) : null}
      <div className="prose prose-sm mt-9 max-w-none prose-headings:font-display prose-headings:uppercase prose-headings:tracking-wide prose-a:text-primary dark:prose-invert">
        {children}
      </div>
    </div>
  );
}
