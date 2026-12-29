import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ArrowRight, ShieldCheck, Truck, MapPin, Wrench } from "lucide-react";
import { SITE, BRAND_PROMISE, CORVETTE_GENERATIONS, MUSTANG_GENERATIONS } from "@/lib/constants";
import { slugify, cn } from "@/lib/utils";
import { YmmSelector } from "@/components/fitment/ymm-selector";
import { Reveal } from "@/components/motion/reveal";
import { TiltCard } from "@/components/motion/tilt-card";
import { PartCard } from "@/components/catalog/part-card";
import { listParts, type PartCard as PartCardData } from "@/lib/catalog";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * Landing page — editorial-split showroom. A cinematic hero that frames real
 * inventory photos in nested "double-bezel" tiles, a live featured row, two
 * premium brand-lane doors (Chevrolet / Ford) and a closing CTA — every block
 * enters with a blur-fade-up on scroll.
 */
export default async function HomePage() {
  const [{ parts: featured }, { parts: chevy }, { parts: ford }] = await Promise.all([
    listParts({ sort: "newest", pageSize: 10 }),
    listParts({ make: "Chevrolet", pageSize: 6 }),
    listParts({ make: "Ford", pageSize: 6 }),
  ]);
  const heroShots = featured.filter((p) => p.image).slice(0, 4);

  return (
    <>
      {/* ───────────────── Hero ───────────────── */}
      <section className="relative overflow-hidden">
        {/* ambient colour orbs — the two brand lanes, softly */}
        <div className="pointer-events-none absolute -left-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-[hsl(var(--chevy)/0.14)] blur-[120px]" />
        <div className="pointer-events-none absolute -right-40 top-10 h-[32rem] w-[32rem] rounded-full bg-[hsl(var(--ford)/0.16)] blur-[120px]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.4] [background-image:linear-gradient(to_right,hsl(var(--border))_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border))_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(70%_55%_at_50%_0%,#000,transparent)]" />

        <div className="container relative grid items-center gap-12 py-16 md:py-24 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
          {/* Left — editorial copy + selector */}
          <div className="max-w-xl">
            <Reveal as="div">
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-chevy" />
                Chevrolet
                <span className="mx-0.5 h-1.5 w-1.5 rounded-full bg-ford" />
                Ford · Verified Fitment
              </span>
            </Reveal>

            <Reveal as="h1" delay={80} className="mt-6 font-display text-[clamp(2.75rem,7vw,5.25rem)] font-bold uppercase leading-[0.95] tracking-tight">
              Parts that fit.
              <span className="mt-1 block bg-gradient-to-r from-primary via-[hsl(351_85%_60%)] to-primary bg-clip-text text-transparent">
                Muscle that lasts.
              </span>
            </Reveal>

            <Reveal as="p" delay={150} className="mt-6 max-w-md text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">
              {BRAND_PROMISE} Road-tested performance &amp; restoration parts for Corvette, Camaro,
              Silverado, Mustang, F-150 and more — matched to your exact year, make and model.
            </Reveal>

            {/* YMM selector in a double-bezel tray */}
            <Reveal delay={220} className="mt-8">
              <div className="rounded-[1.75rem] bg-foreground/[0.04] p-1.5 ring-1 ring-foreground/10 shadow-[0_24px_70px_-32px_hsl(var(--foreground)/0.4)]">
                <YmmSelector className="rounded-[calc(1.75rem-0.375rem)] border-0 bg-card shadow-inner" />
              </div>
            </Reveal>

            <Reveal delay={300} className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-4">
              <CtaLink href="/parts" label="Browse all parts" />
              <dl className="flex items-center gap-6">
                <Stat value="50" label="States shipped" />
                <span className="h-8 w-px bg-border" />
                <Stat value="2" label="Marques, done right" />
              </dl>
            </Reveal>
          </div>

          {/* Right — asymmetric bento of real inventory */}
          {heroShots.length >= 2 && (
            <div className="relative hidden lg:block">
              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-5 pt-12">
                  <Reveal delay={120}><HeroFrame part={heroShots[0]} priority ratio="aspect-[4/5]" tilt="-rotate-2" /></Reveal>
                  {heroShots[1] && <Reveal delay={260}><HeroFrame part={heroShots[1]} ratio="aspect-square" tilt="rotate-1" /></Reveal>}
                </div>
                <div className="space-y-5">
                  {heroShots[2] && <Reveal delay={200}><HeroFrame part={heroShots[2]} ratio="aspect-square" tilt="rotate-2" /></Reveal>}
                  {heroShots[3] && <Reveal delay={340}><HeroFrame part={heroShots[3]} ratio="aspect-[4/5]" tilt="-rotate-1" /></Reveal>}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Live inventory marquee */}
        <div className="border-y border-border bg-card/60 py-3 backdrop-blur">
          <div className="flex gap-10 overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)]">
            <div className="flex shrink-0 animate-marquee items-center gap-10 whitespace-nowrap pr-10">
              {MARQUEE.concat(MARQUEE).map((w, i) => (
                <span key={i} className="inline-flex items-center gap-10 font-display text-sm font-semibold uppercase tracking-[0.3em] text-muted-foreground">
                  {w}
                  <span className="h-1 w-1 rounded-full bg-primary" />
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ───────────────── Trust ───────────────── */}
      <section className="container py-16">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {TRUST.map((t, i) => (
            <Reveal key={t.title} delay={i * 80}>
              <div className="flex h-full items-start gap-3 rounded-2xl border border-border bg-card p-4 shadow-[0_10px_40px_-24px_hsl(var(--foreground)/0.3)]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <t.icon className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <div>
                  <p className="text-sm font-semibold">{t.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{t.sub}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ───────────────── Featured ───────────────── */}
      {featured.length > 0 && (
        <section className="container pb-20">
          <SectionHead eyebrow="Fresh inventory" title="Just landed" href="/parts" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
            {featured.slice(0, 8).map((p, i) => (
              <Reveal key={p.id} variant="zoom" delay={(i % 4) * 70}>
                <PartCard part={p} priority={i < 4} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ───────────────── Brand lanes / "doors" ───────────────── */}
      <section className="container pb-20">
        <Reveal as="div" className="mb-8 text-center">
          <Eyebrow>Two marques. One specialist.</Eyebrow>
          <h2 className="mt-3 font-display text-display-md font-bold uppercase">Pick your lane</h2>
        </Reveal>
        <div className="grid gap-5 md:grid-cols-2">
          <Reveal variant="left">
            <BrandDoor
              lane="chevy"
              name="Chevrolet"
              tagline="Corvette · Camaro · Silverado"
              href="/parts/chevrolet"
              image={chevy.find((p) => p.image)?.image ?? null}
              gens={CORVETTE_GENERATIONS.slice(-5).map((g) => ({ label: `${g.code} Corvette`, href: `/corvette/${g.code.toLowerCase()}` }))}
            />
          </Reveal>
          <Reveal variant="right">
            <BrandDoor
              lane="ford"
              name="Ford"
              tagline="Mustang · F-150 · Bronco"
              href="/parts/ford"
              image={ford.find((p) => p.image)?.image ?? null}
              gens={MUSTANG_GENERATIONS.slice(-5).map((g) => ({ label: `${g.code} Mustang`, href: `/mustang/${slugify(g.code)}` }))}
            />
          </Reveal>
        </div>
      </section>

      {/* ───────────────── Closing CTA ───────────────── */}
      <section className="container pb-24">
        <Reveal variant="zoom">
          <div className="relative overflow-hidden rounded-[2rem] bg-foreground/[0.04] p-1.5 ring-1 ring-foreground/10">
            <div className="relative overflow-hidden rounded-[calc(2rem-0.375rem)] bg-gradient-to-br from-secondary via-card to-accent px-6 py-16 text-center shadow-[inset_0_1px_1px_hsl(0_0%_100%/0.6)]">
              <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[hsl(var(--chevy)/0.18)] blur-[90px]" />
              <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-[hsl(var(--ford)/0.2)] blur-[90px]" />
              <div className="relative mx-auto flex max-w-lg flex-col items-center gap-5">
                <Eyebrow>No guesswork</Eyebrow>
                <h2 className="font-display text-display-md font-bold uppercase leading-tight">Not sure what fits?</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Tell us your year, make and model once — we&apos;ll show only the parts that fit.
                  {" "}{SITE.shortName} ships to all 50 states.
                </p>
                <CtaLink href="/fitment" label="Select my vehicle" filled />
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}

/* ───────────────────────── pieces ───────────────────────── */

const MARQUEE = ["Corvette", "Mustang", "Camaro", "F-150", "Silverado", "Bronco", "Z06", "Shelby GT"];

const TRUST = [
  { icon: ShieldCheck, title: "Road-tested quality", sub: "Inspected, proven parts" },
  { icon: Truck, title: "Fast, tracked shipping", sub: "Out the door quickly" },
  { icon: MapPin, title: "Ships all 50 states", sub: "Anywhere in the US" },
  { icon: Wrench, title: "Real fitment help", sub: "Talk to a human" },
] as const;

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
      {children}
    </span>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <dd className="font-display text-2xl font-bold leading-none tabular-nums">{value}</dd>
      <dt className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">{label}</dt>
    </div>
  );
}

function SectionHead({ eyebrow, title, href }: { eyebrow: string; title: string; href: string }) {
  return (
    <div className="mb-7 flex items-end justify-between gap-4">
      <Reveal as="div">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="mt-3 font-display text-display-md font-bold uppercase">{title}</h2>
      </Reveal>
      <Link href={href} className="group hidden items-center gap-2 text-sm font-semibold text-primary sm:inline-flex">
        View all
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 transition-transform duration-500 ease-smooth group-hover:translate-x-0.5">
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </Link>
    </div>
  );
}

function CtaLink({ href, label, filled = false }: { href: string; label: string; filled?: boolean }) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex items-center gap-3 rounded-full py-2.5 pl-6 pr-2.5 text-sm font-semibold transition-transform duration-300 ease-smooth active:scale-[0.98]",
        filled
          ? "bg-primary text-primary-foreground shadow-[0_14px_40px_-16px_hsl(var(--primary)/0.8)]"
          : "border border-border bg-card text-foreground hover:border-primary/40",
      )}
    >
      {label}
      <span
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-full transition-transform duration-300 ease-smooth group-hover:translate-x-0.5 group-hover:-translate-y-0.5",
          filled ? "bg-primary-foreground/20" : "bg-primary/10 text-primary",
        )}
      >
        <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
      </span>
    </Link>
  );
}

function HeroFrame({
  part,
  ratio,
  tilt,
  priority = false,
}: {
  part: PartCardData;
  ratio: string;
  tilt: string;
  priority?: boolean;
}) {
  return (
    <TiltCard className={cn(tilt, "transition-transform duration-500 ease-smooth hover:-translate-y-1")} max={9}>
      <Link
        href={`/parts/${part.slug}`}
        className="group block rounded-3xl bg-foreground/[0.04] p-1.5 shadow-soft-lg ring-1 ring-foreground/10"
      >
        <div className={cn("img-sheen relative overflow-hidden rounded-[calc(1.75rem-0.375rem)] bg-gradient-to-br from-muted to-secondary", ratio)}>
          {part.image && (
            <Image
              src={part.image.url}
              alt={part.image.alt}
              fill
              sizes="(max-width:1024px) 0px, 25vw"
              priority={priority}
              className="object-cover transition-transform duration-700 ease-smooth group-hover:scale-110"
            />
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-3 pt-8">
            <p className="line-clamp-1 text-xs font-semibold text-white">{part.name}</p>
          </div>
        </div>
      </Link>
    </TiltCard>
  );
}

function BrandDoor({
  lane,
  name,
  tagline,
  href,
  image,
  gens,
}: {
  lane: "chevy" | "ford";
  name: string;
  tagline: string;
  href: string;
  image: { url: string; alt: string } | null;
  gens: { label: string; href: string }[];
}) {
  const laneBg = lane === "chevy" ? "bg-chevy-wash" : "bg-ford-wash";
  const dot = lane === "chevy" ? "bg-chevy" : "bg-ford";
  const text = lane === "chevy" ? "text-chevy" : "text-ford";
  const bar = lane === "chevy" ? "bg-chevy" : "bg-ford";
  return (
    <Link
      href={href}
      className={cn(
        "group relative flex h-full min-h-[18rem] flex-col justify-between overflow-hidden rounded-[2rem] border border-border bg-card shadow-soft-lg transition-all duration-500 ease-smooth hover:-translate-y-1.5 hover:shadow-soft-xl",
        laneBg,
      )}
    >
      {/* lane accent bar */}
      <span className={cn("absolute inset-x-0 top-0 h-1", bar)} />

      {/* Full-height product image bleeding off the right, faded into the card */}
      {image && (
        <div className="img-sheen pointer-events-none absolute inset-y-0 right-0 w-1/2 overflow-hidden">
          <Image
            src={image.url}
            alt={image.alt}
            fill
            sizes="(max-width:768px) 50vw, 25vw"
            className="object-cover opacity-90 transition-transform duration-700 ease-smooth group-hover:scale-105"
          />
          {/* fade the image into the card from the left */}
          <div className="absolute inset-0 bg-gradient-to-r from-card via-card/55 to-transparent" />
        </div>
      )}

      <div className="relative p-7">
        <span className={cn("inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em]", text)}>
          <span className={cn("h-2 w-2 rounded-full", dot)} />
          {tagline}
        </span>
        <h3 className="mt-3 font-display text-5xl font-bold uppercase leading-[0.9]">{name}</h3>
      </div>

      <div className="relative p-7 pt-0">
        <div className="flex flex-wrap gap-2">
          {gens.map((g) => (
            <span
              key={g.href}
              className="rounded-full border border-border bg-card/80 px-3 py-1 text-xs font-medium text-foreground backdrop-blur-sm"
            >
              {g.label}
            </span>
          ))}
        </div>
        <span className={cn("mt-5 inline-flex items-center gap-2 text-sm font-semibold", text)}>
          Shop all {name}
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground/5 transition-transform duration-500 ease-smooth group-hover:translate-x-1">
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </span>
      </div>
    </Link>
  );
}
