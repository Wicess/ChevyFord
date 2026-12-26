import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Gauge, Wrench, PackageCheck, MapPin } from "lucide-react";
import { SITE, BRAND_PROMISE, CORVETTE_GENERATIONS, MUSTANG_GENERATIONS } from "@/lib/constants";
import { slugify } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { YmmSelector } from "@/components/fitment/ymm-selector";

// Keep the layout's full-brand default <title> (don't run it through the
// `· <brand>` template); just add the self-referencing canonical.
export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * Homepage (Step 5 app-shell milestone). The real YMM fitment selector takes
 * over the hero's primary action in Step 6; featured products + categories fill
 * in once the catalog is seeded (Step 4). Generation hubs are linked now to
 * seed the internal-link mesh early.
 */
export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-carbon-gradient text-brand-silver">
        <div className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] [background-size:44px_44px]" />
        <div className="container relative z-10 flex flex-col items-start py-20 md:py-28">
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.35em] text-brand-torch-bright">
            Chevrolet · Ford · Verified Fitment
          </p>
          <h1 className="max-w-3xl font-display text-display-xl font-bold uppercase leading-[1.02] text-white">
            Parts that fit.
            <br />
            <span className="text-primary">Muscle that lasts.</span>
          </h1>
          <p className="mt-6 max-w-xl text-balance text-base leading-relaxed text-brand-chrome md:text-lg">
            {BRAND_PROMISE} Road-tested performance and restoration parts for Corvette, Camaro,
            Silverado, Mustang, F-150 and more — matched to your exact year, make and model.
          </p>
          <YmmSelector className="mt-9 w-full max-w-3xl bg-background/95 backdrop-blur" />

          <Link
            href="/parts"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-brand-chrome transition-colors hover:text-white"
          >
            Or browse all parts
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-b border-border bg-background">
        <div className="container grid grid-cols-2 gap-6 py-8 md:grid-cols-4">
          <TrustItem icon={PackageCheck} title="Verified fitment" sub="Matched to your VIN-level vehicle" />
          <TrustItem icon={Gauge} title="Road-tested" sub="Premium-grade, proven parts" />
          <TrustItem icon={MapPin} title="Ships 50 states" sub="Fast, fully tracked delivery" />
          <TrustItem icon={Wrench} title="Expert support" sub="Real help choosing the right part" />
        </div>
      </section>

      {/* Generation hubs — Corvette */}
      <GenerationRow
        eyebrow="Chevrolet Corvette"
        title="Shop Corvette by generation"
        href="/parts/chevrolet/corvette"
        items={CORVETTE_GENERATIONS.map((g) => ({
          label: `${g.code} Corvette`,
          years: g.years,
          href: `/corvette/${g.code.toLowerCase()}`,
        }))}
      />

      {/* Generation hubs — Mustang */}
      <GenerationRow
        eyebrow="Ford Mustang"
        title="Shop Mustang by generation"
        href="/parts/ford/mustang"
        items={MUSTANG_GENERATIONS.map((g) => ({
          label: `${g.code} Mustang`,
          years: g.years,
          href: `/mustang/${slugify(g.code)}`,
        }))}
      />

      {/* Closing CTA */}
      <section className="container py-16">
        <div className="flex flex-col items-center gap-5 rounded-lg border border-border bg-brand-ink px-6 py-12 text-center text-brand-silver">
          <h2 className="font-display text-display-md font-bold uppercase text-white">
            Not sure what fits?
          </h2>
          <p className="max-w-md text-sm text-brand-chrome/80">
            Tell us your year, make and model once — we&apos;ll show only the parts that fit
            {" "}{SITE.shortName} ships to your door.
          </p>
          <Button asChild size="lg">
            <Link href="/fitment">
              Select my vehicle
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}

function TrustItem({
  icon: Icon,
  title,
  sub,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  sub: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-muted-foreground">{sub}</p>
      </div>
    </div>
  );
}

function GenerationRow({
  eyebrow,
  title,
  href,
  items,
}: {
  eyebrow: string;
  title: string;
  href: string;
  items: { label: string; years: string; href: string }[];
}) {
  return (
    <section className="container py-14">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
            {eyebrow}
          </p>
          <h2 className="mt-1 font-display text-display-md font-bold uppercase">{title}</h2>
        </div>
        <Link
          href={href}
          className="hidden items-center gap-1 text-sm font-medium text-primary hover:underline sm:inline-flex"
        >
          View all <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            className="group rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-accent"
          >
            <p className="font-display text-base font-semibold uppercase tracking-wide text-foreground">
              {it.label}
            </p>
            <p className="mt-1 font-mono text-xs text-muted-foreground">{it.years}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
              Shop parts <ArrowRight className="h-3 w-3" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
