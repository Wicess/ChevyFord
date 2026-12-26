import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  MAKES,
  CHEVY_MODELS,
  FORD_MODELS,
  CORVETTE_GENERATIONS,
  MUSTANG_GENERATIONS,
} from "@/lib/constants";
import { slugify } from "@/lib/utils";
import { YmmSelector } from "@/components/fitment/ymm-selector";

export const metadata: Metadata = {
  title: "Find Parts by Vehicle — Year, Make & Model Fitment",
  description:
    "Select your year, make and model to see Chevrolet and Ford parts that fit your exact vehicle — Corvette, Camaro, Silverado, Mustang, F-150 and more. Verified fitment, ships to all 50 states.",
  alternates: { canonical: "/fitment" },
};

export default function FitmentPage() {
  return (
    <div className="container py-10 md:py-14">
      <header className="max-w-2xl">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
          Shop by Vehicle
        </p>
        <h1 className="mt-2 font-display text-display-md font-bold uppercase">
          Find the right parts for your {MAKES.join(" or ")}
        </h1>
        <p className="mt-3 text-muted-foreground">
          Pick your vehicle once and we&apos;ll keep it in your garage — every page then shows
          whether a part fits. Fitment is matched by year, make and model, so you order with
          confidence.
        </p>
      </header>

      <YmmSelector className="mt-6 max-w-3xl" />

      {/* Browse by marque — internal-link surface */}
      <section className="mt-14 grid gap-10 md:grid-cols-2">
        <MarqueColumn
          heading="Chevrolet"
          intro="Corvette, Camaro, Silverado and the full Chevy lineup."
          allHref="/parts/chevrolet"
          models={CHEVY_MODELS}
          makeSlug="chevrolet"
          generations={CORVETTE_GENERATIONS.map((g) => ({
            label: `${g.code} Corvette`,
            years: g.years,
            href: `/corvette/${g.code.toLowerCase()}`,
          }))}
          genHeading="Corvette by generation"
        />
        <MarqueColumn
          heading="Ford"
          intro="Mustang, F-150, Bronco and the full Ford lineup."
          allHref="/parts/ford"
          models={FORD_MODELS}
          makeSlug="ford"
          generations={MUSTANG_GENERATIONS.map((g) => ({
            label: `${g.code} Mustang`,
            years: g.years,
            href: `/mustang/${slugify(g.code)}`,
          }))}
          genHeading="Mustang by generation"
        />
      </section>

      {/* Fitment FAQ — AEO answer blocks + real content (not a thin page) */}
      <section className="mt-16 max-w-2xl">
        <h2 className="font-display text-display-md font-bold uppercase">How fitment works</h2>
        <dl className="mt-5 space-y-5">
          <Faq q="How do I know a part fits my vehicle?">
            Select your year, make and model above. We match each part against that exact vehicle
            and show a clear &ldquo;Fits your vehicle&rdquo; confirmation on the parts that do. If a
            part has fitment notes (trim, engine, or option codes), they&apos;re listed on the
            product page.
          </Faq>
          <Faq q="What if my exact year isn't listed?">
            Year ranges in the picker are a starting point. The final word is the fitment table on
            each product page, which lists every vehicle a part is confirmed for. When in doubt,
            contact us with your VIN and we&apos;ll confirm before you buy.
          </Faq>
          <Faq q="Do you ship to my state?">
            Yes — we ship to all 50 US states with fast, fully tracked delivery. Some emissions- or
            performance-related parts are labeled for off-road use; those labels appear on the
            product page.
          </Faq>
        </dl>
      </section>
    </div>
  );
}

function MarqueColumn({
  heading,
  intro,
  allHref,
  models,
  makeSlug,
  generations,
  genHeading,
}: {
  heading: string;
  intro: string;
  allHref: string;
  models: readonly string[];
  makeSlug: string;
  generations: { label: string; years: string; href: string }[];
  genHeading: string;
}) {
  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold uppercase">{heading}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{intro}</p>
        </div>
        <Link
          href={allHref}
          className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-primary hover:underline"
        >
          All {heading} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <p className="mt-5 font-display text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        {genHeading}
      </p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {generations.map((g) => (
          <li key={g.href}>
            <Link
              href={g.href}
              className="inline-flex items-baseline gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm transition-colors hover:border-primary/50 hover:bg-accent"
            >
              {g.label}
              <span className="font-mono text-[11px] text-muted-foreground">{g.years}</span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-6 font-display text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        By model
      </p>
      <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">
        {models.map((m) => (
          <li key={m}>
            <Link
              href={`/parts/${makeSlug}/${slugify(m)}`}
              className="text-sm text-foreground/90 transition-colors hover:text-primary"
            >
              {m}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Faq({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-semibold text-foreground">{q}</dt>
      <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{children}</dd>
    </div>
  );
}
