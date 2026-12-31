import Link from "next/link";
import { ChevronRight, ArrowRight, ArrowUpRight } from "lucide-react";
import type { GenerationSummary, Marque } from "@/lib/fitment-pages";
import { marqueModelHref } from "@/lib/fitment-pages";
import { SITE_URL, TRADEMARK_DISCLAIMER } from "@/lib/constants";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeading } from "@/components/layout/page-header";
import { cn } from "@/lib/utils";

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
  // Corvette rides the Chevy (gold) lane; Mustang the Ford (blue) lane.
  const lane = marque === "corvette" ? "chevy" : "ford";
  const laneDot = lane === "chevy" ? "bg-chevy" : "bg-ford";
  const laneText = lane === "chevy" ? "text-chevy" : "text-ford";
  const laneWash = lane === "chevy" ? "bg-chevy-wash" : "bg-ford-wash";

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

      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted-foreground max-md:justify-center">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-foreground">{label}</span>
      </nav>

      {/* Hero — lane-washed double-bezel panel. Mobile: centered masthead
          (eyebrow dropped, title + wave + justified intro + centered CTA);
          desktop (md+) keeps the original left-aligned editorial layout. */}
      <Reveal className="mt-4">
        <div className={cn("relative overflow-hidden rounded-[2rem] border border-border p-1.5 ring-1 ring-foreground/5 shadow-soft", laneWash)}>
          <div className="rounded-[calc(2rem-0.375rem)] bg-card/70 px-6 py-10 backdrop-blur-sm max-md:text-center md:px-10 md:py-12">
            <span className={cn("inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] max-md:hidden", laneText)}>
              <span className={cn("h-1.5 w-1.5 rounded-full", laneDot)} />
              {label} Parts
            </span>
            <h1 className="rise max-w-3xl font-display text-[clamp(2rem,8.5vw,2.75rem)] font-bold uppercase leading-[0.98] tracking-tight [text-wrap:balance] max-md:mx-auto max-md:text-center md:mt-4 md:text-display-lg md:leading-tight">
              {title}
            </h1>
            <span className="title-wave mt-4 md:hidden" aria-hidden />
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground max-md:mx-auto max-md:text-justify">{intro}</p>
            <Link
              href={modelHref}
              className="group mt-7 inline-flex items-center gap-3 rounded-full bg-primary py-2.5 pl-6 pr-2.5 text-sm font-semibold text-primary-foreground shadow-[0_14px_40px_-16px_hsl(var(--primary)/0.8)] transition-transform duration-300 ease-smooth active:scale-[0.98] max-md:mx-auto max-md:flex max-md:w-fit md:mt-6"
            >
              Browse all {label} parts
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/20 transition-transform duration-300 ease-smooth group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </Link>
          </div>
        </div>
      </Reveal>

      <section className="mt-11">
        <Reveal>
          <SectionHeading>Shop {label} by generation</SectionHeading>
        </Reveal>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {generations.map((g, i) => (
            <Reveal key={g.slug} delay={(i % 3) * 70}>
              <Link
                href={`/${marque}/${g.slug}`}
                className="group flex h-full items-center justify-between rounded-2xl border border-border bg-card p-4 shadow-soft transition-all duration-300 ease-smooth hover:-translate-y-1 hover:border-primary/40 hover:shadow-soft-lg active:scale-[0.99]"
              >
                <div>
                  <p className="font-display text-lg font-semibold uppercase tracking-tight">{g.label}</p>
                  <p className="text-xs text-muted-foreground">{g.years}</p>
                </div>
                <span className="flex items-center gap-1 text-sm text-muted-foreground">
                  {g.count > 0 ? `${g.count} part${g.count === 1 ? "" : "s"}` : "Browse"}
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary transition-transform duration-300 ease-smooth group-hover:translate-x-0.5">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <p className="mt-10 text-xs leading-relaxed text-muted-foreground">{TRADEMARK_DISCLAIMER}</p>
    </div>
  );
}
