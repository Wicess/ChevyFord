import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Gauge, Wrench, PackageCheck, MapPin } from "lucide-react";
import { SITE, BRAND_PROMISE, CORVETTE_GENERATIONS, MUSTANG_GENERATIONS } from "@/lib/constants";
import { slugify, cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { YmmSelector } from "@/components/fitment/ymm-selector";
import { Reveal } from "@/components/motion/reveal";
import { PartCard } from "@/components/catalog/part-card";
import { listParts } from "@/lib/catalog";

// Keep the layout's full-brand default <title> (don't run it through the
// `· <brand>` template); just add the self-referencing canonical.
export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * Homepage. A bright showroom hero with the YMM selector, a live Featured
 * Products row (newest in-stock parts), the two brand lanes (Chevrolet = warm,
 * Ford = cool blue) and a closing CTA — all with scroll-reveal motion.
 */
export default async function HomePage() {
  const { parts: featured } = await listParts({ sort: "newest", pageSize: 8 });

  return (
    <>
      {/* Hero — bright showroom with dual brand-lane colour washes */}
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-background via-background to-secondary/50">
        <div className="pointer-events-none absolute inset-0 bg-chevy-wash" />
        <div className="pointer-events-none absolute inset-0 bg-ford-wash" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.5] [background-image:linear-gradient(to_right,hsl(var(--border))_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border))_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(70%_60%_at_50%_0%,#000,transparent)]" />
        <div className="container relative z-10 flex flex-col items-start py-16 md:py-24">
          <Reveal as="p" className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.3em] text-muted-foreground backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-chevy" />
            Chevrolet
            <span className="h-1.5 w-1.5 rounded-full bg-ford" />
            Ford · Verified Fitment
          </Reveal>
          <Reveal as="h1" delay={60} className="max-w-3xl font-display text-display-xl font-bold uppercase leading-[1.02]">
            Parts that fit.
            <br />
            <span className="text-primary">Muscle that lasts.</span>
          </Reveal>
          <Reveal as="p" delay={120} className="mt-5 max-w-xl text-balance text-base leading-relaxed text-muted-foreground md:text-lg">
            {BRAND_PROMISE} Road-tested performance and restoration parts for Corvette, Camaro,
            Silverado, Mustang, F-150 and more — matched to your exact year, make and model.
          </Reveal>
          <Reveal delay={180} className="w-full">
            <YmmSelector className="mt-8 w-full max-w-3xl border border-border bg-card/95 shadow-lg backdrop-blur" />
          </Reveal>
          <Reveal as="div" delay={240}>
            <Link
              href="/parts"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-foreground transition-colors hover:text-primary"
            >
              Or browse all parts
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-b border-border bg-card">
        <div className="container grid grid-cols-2 gap-6 py-8 md:grid-cols-4">
          {TRUST.map((t, i) => (
            <Reveal key={t.title} delay={i * 70}>
              <TrustItem icon={t.icon} title={t.title} sub={t.sub} />
            </Reveal>
          ))}
        </div>
      </section>

      {/* Featured products */}
      {featured.length > 0 && (
        <section className="container py-14">
          <div className="mb-6 flex items-end justify-between gap-4">
            <Reveal as="div">
              <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
                Fresh inventory
              </p>
              <h2 className="mt-1 font-display text-display-md font-bold uppercase">Featured parts</h2>
            </Reveal>
            <Link
              href="/parts"
              className="hidden items-center gap-1 text-sm font-medium text-primary hover:underline sm:inline-flex"
            >
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {featured.map((p, i) => (
              <Reveal key={p.id} variant="zoom" delay={(i % 4) * 60}>
                <PartCard part={p} priority={i < 4} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* Generation lanes — Chevrolet (warm) + Ford (cool) */}
      <GenerationRow
        lane="chevy"
        eyebrow="Chevrolet Corvette"
        title="Shop Corvette by generation"
        href="/parts/chevrolet/corvette"
        items={CORVETTE_GENERATIONS.map((g) => ({
          label: `${g.code} Corvette`,
          years: g.years,
          href: `/corvette/${g.code.toLowerCase()}`,
        }))}
      />
      <GenerationRow
        lane="ford"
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
        <Reveal variant="zoom">
          <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-secondary to-accent px-6 py-14 text-center">
            <div className="pointer-events-none absolute inset-0 bg-chevy-wash" />
            <div className="pointer-events-none absolute inset-0 bg-ford-wash" />
            <div className="relative z-10 mx-auto flex max-w-md flex-col items-center gap-5">
              <h2 className="font-display text-display-md font-bold uppercase">Not sure what fits?</h2>
              <p className="text-sm text-muted-foreground">
                Tell us your year, make and model once — we&apos;ll show only the parts that fit.
                {" "}{SITE.shortName} ships to all 50 states.
              </p>
              <Button asChild size="lg">
                <Link href="/fitment">
                  Select my vehicle
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}

const TRUST = [
  { icon: PackageCheck, title: "Verified fitment", sub: "Matched to your VIN-level vehicle" },
  { icon: Gauge, title: "Road-tested", sub: "Premium-grade, proven parts" },
  { icon: MapPin, title: "Ships 50 states", sub: "Fast, fully tracked delivery" },
  { icon: Wrench, title: "Expert support", sub: "Real help choosing the right part" },
] as const;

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
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-muted-foreground">{sub}</p>
      </div>
    </div>
  );
}

function GenerationRow({
  lane,
  eyebrow,
  title,
  href,
  items,
}: {
  lane: "chevy" | "ford";
  eyebrow: string;
  title: string;
  href: string;
  items: { label: string; years: string; href: string }[];
}) {
  const laneDot = lane === "chevy" ? "bg-chevy" : "bg-ford";
  const laneText = lane === "chevy" ? "group-hover:text-chevy" : "group-hover:text-ford";
  const laneBorder = lane === "chevy" ? "hover:border-chevy/50" : "hover:border-ford/50";
  const wash = lane === "chevy" ? "bg-chevy-wash" : "bg-ford-wash";

  return (
    <section className={cn("relative overflow-hidden py-14", wash)}>
      <div className="container">
        <div className="mb-6 flex items-end justify-between gap-4">
          <Reveal as="div">
            <p className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
              <span className={cn("h-2 w-2 rounded-full", laneDot)} />
              {eyebrow}
            </p>
            <h2 className="mt-1.5 font-display text-display-md font-bold uppercase">{title}</h2>
          </Reveal>
          <Link
            href={href}
            className={cn(
              "hidden items-center gap-1 text-sm font-medium hover:underline sm:inline-flex",
              lane === "chevy" ? "text-chevy" : "text-ford",
            )}
          >
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {items.map((it, i) => (
            <Reveal key={it.href} delay={(i % 4) * 55}>
              <Link
                href={it.href}
                className={cn(
                  "group flex h-full flex-col rounded-xl border border-border bg-card p-4 shadow-sm transition-all duration-300 ease-smooth hover:-translate-y-1 hover:shadow-lg",
                  laneBorder,
                )}
              >
                <p className={cn("font-display text-base font-semibold uppercase tracking-wide text-foreground transition-colors", laneText)}>
                  {it.label}
                </p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">{it.years}</p>
                <span className={cn("mt-3 inline-flex items-center gap-1 text-xs font-medium opacity-0 transition-opacity group-hover:opacity-100", lane === "chevy" ? "text-chevy" : "text-ford")}>
                  Shop parts <ArrowRight className="h-3 w-3" />
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
