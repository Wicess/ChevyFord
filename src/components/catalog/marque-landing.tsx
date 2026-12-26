import Link from "next/link";
import { ChevronRight, ArrowRight } from "lucide-react";
import type { GenerationSummary, Marque } from "@/lib/fitment-pages";
import { marqueModelHref } from "@/lib/fitment-pages";
import { SITE_URL, TRADEMARK_DISCLAIMER } from "@/lib/constants";

type Props = {
  marque: Marque;
  title: string;
  intro: string;
  generations: GenerationSummary[];
};

function marqueLabel(marque: Marque): string {
  return marque === "corvette" ? "Corvette" : "Mustang";
}

export function MarqueLandingView({ marque, title, intro, generations }: Props) {
  const label = marqueLabel(marque);
  const modelHref = marqueModelHref(marque);

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: `${label} Parts`, item: `${SITE_URL}/${marque}` },
    ],
  };

  return (
    <div className="container py-8 md:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />

      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-foreground">{label}</span>
      </nav>

      <header className="mt-4 max-w-3xl">
        <h1 className="font-display text-display-md font-bold uppercase tracking-tight md:text-display-lg">
          {title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">{intro}</p>
        <Link
          href={modelHref}
          className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          Browse all {label} parts <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      <section className="mt-8">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">
          Shop {label} by generation
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {generations.map((g) => (
            <Link
              key={g.slug}
              href={`/${marque}/${g.slug}`}
              className="group flex items-center justify-between rounded-lg border border-border bg-card p-4 transition hover:border-primary hover:shadow-sm"
            >
              <div>
                <p className="font-display text-lg font-semibold uppercase tracking-tight">{g.label}</p>
                <p className="text-xs text-muted-foreground">{g.years}</p>
              </div>
              <span className="text-sm text-muted-foreground">
                {g.count > 0 ? `${g.count} part${g.count === 1 ? "" : "s"}` : "Browse"}
                <ArrowRight className="ml-1 inline h-3.5 w-3.5 text-primary transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <p className="mt-10 text-xs leading-relaxed text-muted-foreground">{TRADEMARK_DISCLAIMER}</p>
    </div>
  );
}
