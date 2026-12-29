import Link from "next/link";
import { ChevronRight, ArrowRight } from "lucide-react";
import type { GenerationHub } from "@/lib/fitment-pages";
import { marqueModelHref } from "@/lib/fitment-pages";
import { PartCard } from "@/components/catalog/part-card";
import { Reveal } from "@/components/motion/reveal";
import { SITE_URL, TRADEMARK_DISCLAIMER } from "@/lib/constants";
import { cn } from "@/lib/utils";

function marqueLabel(marque: GenerationHub["marque"]): string {
  return marque === "corvette" ? "Corvette" : "Mustang";
}

export function GenerationHubView({ hub }: { hub: GenerationHub }) {
  const { marque, gen, content, parts, count, categories, prev, next } = hub;
  const heading = content?.heading ?? `${gen.label} Parts (${gen.years})`;
  const marqueHref = `/${marque}`;
  const modelHref = marqueModelHref(marque);
  const lane = marque === "corvette" ? "chevy" : "ford";
  const laneDot = lane === "chevy" ? "bg-chevy" : "bg-ford";
  const laneText = lane === "chevy" ? "text-chevy" : "text-ford";
  const laneWash = lane === "chevy" ? "bg-chevy-wash" : "bg-ford-wash";

  // Breadcrumb + FAQ structured data (visible content already present below).
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: `${marqueLabel(marque)} Parts`, item: `${SITE_URL}${marqueHref}` },
      { "@type": "ListItem", position: 3, name: gen.label, item: `${SITE_URL}${marqueHref}/${gen.slug}` },
    ],
  };
  const faqLd = content?.faqs.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: content.faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      }
    : null;

  return (
    <div className="container py-8 md:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      {faqLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      )}

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <ChevronRight className="h-3 w-3" />
        <Link href={marqueHref} className="hover:text-foreground">{marqueLabel(marque)}</Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-foreground">{gen.label}</span>
      </nav>

      {/* Header + intro answer block — lane-washed double-bezel panel */}
      <Reveal className="mt-4">
        <div className={cn("relative overflow-hidden rounded-[2rem] border border-border p-1.5 ring-1 ring-foreground/5 shadow-soft", laneWash)}>
          <header className="rounded-[calc(2rem-0.375rem)] bg-card/70 px-6 py-9 backdrop-blur-sm md:px-10 md:py-11">
            <span className={cn("inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em]", laneText)}>
              <span className={cn("h-1.5 w-1.5 rounded-full", laneDot)} />
              {marqueLabel(marque)} · {gen.label}
            </span>
            <h1 className="mt-4 max-w-3xl font-display text-display-md font-bold uppercase tracking-tight md:text-display-lg">
              {heading}
            </h1>
            {content?.intro && (
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">{content.intro}</p>
            )}
          </header>
        </div>
      </Reveal>

      {/* Category facet strip */}
      {categories.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {categories.map((c) => (
            <Link
              key={c.slug}
              href={`/parts/${c.slug}`}
              className="rounded-full border border-border bg-card px-3 py-1 text-sm transition hover:border-primary hover:bg-accent"
            >
              {c.name} <span className="text-muted-foreground">({c.count})</span>
            </Link>
          ))}
        </div>
      )}

      {/* Parts grid */}
      <section className="mt-8">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">
          {count > 0 ? `${count} part${count === 1 ? "" : "s"} that fit the ${gen.label}` : `${gen.label} parts`}
        </h2>
        {parts.length > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {parts.map((p, i) => (
              <Reveal key={p.id} variant="zoom" delay={(i % 4) * 60}>
                <PartCard part={p} priority={i < 4} />
              </Reveal>
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-lg border border-dashed border-border bg-muted/30 p-6 text-sm text-muted-foreground">
            We don&apos;t have {gen.label} parts listed right now.{" "}
            <Link href={modelHref} className="font-medium text-primary hover:underline">
              Browse all {marqueLabel(marque)} parts
            </Link>{" "}
            or{" "}
            <Link href="/contact" className="font-medium text-primary hover:underline">
              tell us what you need
            </Link>
            .
          </div>
        )}
      </section>

      {/* Known for */}
      {content?.knownFor?.length ? (
        <section className="mt-10 max-w-3xl">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">
            What the {gen.label} is known for
          </h2>
          <ul className="mt-3 space-y-2">
            {content.knownFor.map((k, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span>{k}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* FAQ */}
      {content?.faqs?.length ? (
        <section className="mt-10 max-w-3xl">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">
            {gen.label} parts — FAQs
          </h2>
          <dl className="mt-3 divide-y divide-border rounded-lg border border-border">
            {content.faqs.map((f, i) => (
              <div key={i} className="p-4">
                <dt className="font-medium">{f.q}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {/* Internal-link mesh: sibling generations + model hub */}
      <nav aria-label="More generations" className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
        <div className="flex gap-3">
          {prev && (
            <Link href={`${marqueHref}/${prev.slug}`} className="text-sm text-primary hover:underline">
              ← {prev.label}
            </Link>
          )}
          {next && (
            <Link href={`${marqueHref}/${next.slug}`} className="text-sm text-primary hover:underline">
              {next.label} →
            </Link>
          )}
        </div>
        <Link href={marqueHref} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          All {marqueLabel(marque)} generations <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </nav>

      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">{TRADEMARK_DISCLAIMER}</p>
    </div>
  );
}
