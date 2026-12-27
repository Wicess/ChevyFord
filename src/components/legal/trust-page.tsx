import type { ReactNode } from "react";

/** Shared shell for policy / about / legal pages: a constrained, readable
 *  column with editorial type. Content passed as children. */
export function TrustPage({
  title,
  intro,
  updated,
  children,
}: {
  title: string;
  intro?: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <h1 className="font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">
        {title}
      </h1>
      {intro ? (
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">{intro}</p>
      ) : null}
      {updated ? (
        <p className="mt-2 text-xs uppercase tracking-wider text-muted-foreground/70">
          Last updated {updated}
        </p>
      ) : null}
      <div className="prose prose-sm mt-8 max-w-none prose-headings:font-display prose-headings:uppercase prose-headings:tracking-wide prose-a:text-accent dark:prose-invert">
        {children}
      </div>
    </div>
  );
}
