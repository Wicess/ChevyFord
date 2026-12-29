import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  ArrowRight,
  ShieldCheck,
  MapPin,
  BadgeCheck,
  Headphones,
} from "lucide-react";
import { SITE, BRAND_PROMISE, CORVETTE_GENERATIONS, MUSTANG_GENERATIONS } from "@/lib/constants";
import { slugify, cn } from "@/lib/utils";
import { YmmSelector } from "@/components/fitment/ymm-selector";
import { Reveal } from "@/components/motion/reveal";
import { PartCard } from "@/components/catalog/part-card";
import { listParts, getCategoriesWithCounts } from "@/lib/catalog";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * Landing page — a stack of tightly-spaced floating "cards" on a soft grey
 * canvas, alternating light/dark to separate sections (ref: premium agency
 * layout). Design sections use cinematic stock imagery; the product grid uses
 * real inventory. Everything eases in on scroll.
 */
export default async function HomePage() {
  const [{ parts: featured }, categories] = await Promise.all([
    listParts({ sort: "newest", pageSize: 8 }),
    getCategoriesWithCounts(),
  ]);

  // Category tiles (stock imagery, not product photos), mapped to real slugs.
  const tileDefs = [
    { name: "Performance", label: "Engine & Performance", img: "/brand/sections/cat-engine.webp" },
    { name: "Wheels & Tires", label: "Wheels & Tires", img: "/brand/sections/cat-wheels.webp" },
    { name: "Interior", label: "Interior", img: "/brand/sections/cat-interior.webp" },
    { name: "Body & Exterior", label: "Body & Exterior", img: "/brand/sections/cat-body.webp" },
  ];
  const tiles = tileDefs.map((t) => {
    const cat = categories.find((c) => c.name === t.name);
    return { ...t, href: cat ? `/parts/${cat.slug}` : `/parts/${slugify(t.name)}`, count: cat?.count ?? 0 };
  });

  return (
    <div className="container space-y-3 py-3 md:space-y-4 md:py-4">
      {/* ═══════════ 1 · Cinematic hero (dark) ═══════════ */}
      <Reveal>
        <section className="relative flex min-h-[32rem] overflow-hidden rounded-[2rem] bg-[#0b0d11] shadow-soft-lg md:min-h-[40rem]">
          <Image
            src="/brand/hero-muscle.webp"
            alt="American muscle car detailed in a workshop"
            fill
            priority
            sizes="100vw"
            className="object-cover object-[68%_center]"
          />
          {/* readability overlays */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#070809] via-[#070809]/80 to-[#070809]/10" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070809] via-transparent to-[#070809]/30" />

          <div className="relative z-10 flex w-full flex-col justify-center gap-6 p-7 sm:p-10 md:p-16">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/85 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-chevy" />
                Chevrolet
                <span className="h-1.5 w-1.5 rounded-full bg-ford" />
                Ford · Verified Fitment
              </span>

              <h1 className="mt-6 font-display text-[clamp(2.75rem,7vw,5.5rem)] font-bold uppercase leading-[0.92] tracking-tight text-white">
                Parts that fit.
                <span className="block text-primary">Muscle that lasts.</span>
              </h1>

              <p className="mt-5 max-w-lg text-pretty text-base leading-relaxed text-zinc-300 md:text-lg">
                {BRAND_PROMISE} Road-tested performance &amp; restoration parts for Corvette,
                Camaro, Silverado, Mustang &amp; F-150 — matched to your exact vehicle.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <HeroCta href="#find" label="Find my vehicle" filled />
                <HeroCta href="/parts" label="Browse all parts" />
              </div>
            </div>

            {/* stat strip */}
            <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-4 border-t border-white/10 pt-6">
              <HeroStat value="258+" label="Parts in stock" />
              <HeroStat value="50" label="States shipped" />
              <HeroStat value="2" label="Marques, done right" />
            </dl>
          </div>
        </section>
      </Reveal>

      {/* ═══════════ 2 · Vehicle search band (light) ═══════════ */}
      <Reveal>
        <section id="find" className="scroll-mt-24 rounded-[2rem] bg-card p-6 shadow-soft md:p-8">
          <YmmSelector className="border-0 bg-transparent p-0 shadow-none" />
        </section>
      </Reveal>

      {/* ═══════════ 3 · Why AMP Direct (light) ═══════════ */}
      <Reveal>
        <section className="grid gap-8 rounded-[2rem] bg-card p-6 shadow-soft md:p-10 lg:grid-cols-[1.1fr_1.2fr_1fr] lg:items-center">
          <div>
            <Eyebrow>Why AMP Direct</Eyebrow>
            <h2 className="mt-3 font-display text-display-md font-bold uppercase leading-tight">
              Built for people who know their build
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              A specialist for two marques, not a catalog of everything. Every part is inspected,
              road-tested where we can, and matched to the exact year, make and model it fits —
              so you order once and bolt it on.
            </p>
            <Link
              href="/parts"
              className="group mt-5 inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm font-semibold text-background transition-transform duration-300 ease-smooth active:scale-[0.98]"
            >
              Browse all parts
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="img-sheen group relative aspect-[4/3] overflow-hidden rounded-3xl ring-1 ring-foreground/10">
            <Image
              src="/brand/sections/about-workshop.webp"
              alt="Technician rebuilding a suspension strut in the workshop"
              fill
              sizes="(max-width:1024px) 100vw, 40vw"
              className="object-cover transition-transform duration-700 ease-smooth group-hover:scale-105"
            />
          </div>

          <ul className="space-y-4">
            {WHY.map((w) => (
              <li key={w.title} className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <w.icon className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <div>
                  <p className="text-sm font-semibold">{w.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{w.sub}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </Reveal>

      {/* ═══════════ 4 · Shop by category (light) ═══════════ */}
      <Reveal>
        <section className="rounded-[2rem] bg-card p-6 shadow-soft md:p-10">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <Eyebrow>Shop by category</Eyebrow>
              <h2 className="mt-3 font-display text-display-md font-bold uppercase">
                Everything for your build
              </h2>
            </div>
            <Link href="/parts" className="group hidden items-center gap-2 text-sm font-semibold text-primary sm:inline-flex">
              Browse all
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 transition-transform duration-300 group-hover:translate-x-0.5">
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            {tiles.map((t, i) => (
              <Reveal key={t.name} variant="zoom" delay={(i % 4) * 70}>
                <Link
                  href={t.href}
                  className="group relative block aspect-[4/5] overflow-hidden rounded-2xl ring-1 ring-foreground/10"
                >
                  <Image
                    src={t.img}
                    alt={t.label}
                    fill
                    sizes="(max-width:1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-700 ease-smooth group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4">
                    <div>
                      <p className="font-display text-base font-bold uppercase leading-tight text-white">
                        {t.label}
                      </p>
                      {t.count > 0 && (
                        <p className="text-[11px] text-white/70">{t.count} parts</p>
                      )}
                    </div>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/90 text-foreground transition-transform duration-300 ease-smooth group-hover:-translate-y-0.5">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      </Reveal>

      {/* ═══════════ 5 · Pick your lane (dark) ═══════════ */}
      <Reveal>
        <section className="rounded-[2rem] bg-[#0b0d11] p-6 shadow-soft md:p-10">
          <div className="mb-7 text-center">
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-white/70">
              Two marques · One specialist
            </span>
            <h2 className="mt-3 font-display text-display-md font-bold uppercase text-white">
              Pick your lane
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Lane
              lane="chevy"
              name="Chevrolet"
              tagline="Corvette · Camaro · Silverado"
              href="/parts/chevrolet"
              gens={CORVETTE_GENERATIONS.slice(-5).map((g) => `${g.code} Corvette`)}
            />
            <Lane
              lane="ford"
              name="Ford"
              tagline="Mustang · F-150 · Bronco"
              href="/parts/ford"
              gens={MUSTANG_GENERATIONS.slice(-5).map((g) => `${g.code} Mustang`)}
            />
          </div>
        </section>
      </Reveal>

      {/* ═══════════ 6 · Just landed (light, product grid) ═══════════ */}
      {featured.length > 0 && (
        <Reveal>
          <section className="rounded-[2rem] bg-card p-6 shadow-soft md:p-10">
            <div className="mb-6 flex items-end justify-between gap-4">
              <div>
                <Eyebrow>Fresh inventory</Eyebrow>
                <h2 className="mt-3 font-display text-display-md font-bold uppercase">Just landed</h2>
              </div>
              <Link href="/parts" className="group hidden items-center gap-2 text-sm font-semibold text-primary sm:inline-flex">
                View all
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 transition-transform duration-300 group-hover:translate-x-0.5">
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
              {featured.slice(0, 8).map((p, i) => (
                <Reveal key={p.id} variant="zoom" delay={(i % 4) * 60}>
                  <PartCard part={p} priority={i < 4} />
                </Reveal>
              ))}
            </div>
          </section>
        </Reveal>
      )}

      {/* ═══════════ 7 · Closing CTA (dark) ═══════════ */}
      <Reveal>
        <section className="relative overflow-hidden rounded-[2rem] bg-[#0b0d11] p-8 text-center shadow-soft md:p-14">
          <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-[hsl(var(--chevy)/0.25)] blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-[hsl(var(--ford)/0.28)] blur-[90px]" />
          <div className="relative mx-auto flex max-w-lg flex-col items-center gap-4">
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-white/70">
              No guesswork
            </span>
            <h2 className="font-display text-display-md font-bold uppercase leading-tight text-white">
              Not sure what fits?
            </h2>
            <p className="text-sm leading-relaxed text-zinc-300">
              Tell us your year, make and model once — we&apos;ll show only the parts that fit.
              {" "}{SITE.shortName} ships to all 50 states.
            </p>
            <HeroCta href="#find" label="Select my vehicle" filled />
          </div>
        </section>
      </Reveal>
    </div>
  );
}

/* ───────────────────────── pieces ───────────────────────── */

const WHY = [
  { icon: BadgeCheck, title: "Verified fitment", sub: "Matched to your exact year, make & model" },
  { icon: ShieldCheck, title: "Road-tested quality", sub: "Inspected, proven parts — no mystery boxes" },
  { icon: MapPin, title: "Ships all 50 states", sub: "Fast, tracked dispatch anywhere in the US" },
  { icon: Headphones, title: "Real fitment help", sub: "Talk to a human who knows the platform" },
] as const;

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-border bg-secondary px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
      <span className="mr-2 h-1.5 w-1.5 rounded-full bg-primary" />
      {children}
    </span>
  );
}

function HeroStat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <dd className="font-display text-3xl font-bold leading-none tabular-nums text-white">{value}</dd>
      <dt className="mt-1 text-[11px] uppercase tracking-wide text-zinc-400">{label}</dt>
    </div>
  );
}

function HeroCta({ href, label, filled = false }: { href: string; label: string; filled?: boolean }) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex items-center gap-3 rounded-full py-2.5 pl-6 pr-2.5 text-sm font-semibold transition-transform duration-300 ease-smooth active:scale-[0.98]",
        filled
          ? "bg-primary text-primary-foreground shadow-[0_14px_40px_-16px_hsl(var(--primary)/0.9)]"
          : "border border-white/25 text-white hover:bg-white/10",
      )}
    >
      {label}
      <span
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-full transition-transform duration-300 ease-smooth group-hover:translate-x-0.5 group-hover:-translate-y-0.5",
          filled ? "bg-primary-foreground/20" : "bg-white/10",
        )}
      >
        <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
      </span>
    </Link>
  );
}

function Lane({
  lane,
  name,
  tagline,
  href,
  gens,
}: {
  lane: "chevy" | "ford";
  name: string;
  tagline: string;
  href: string;
  gens: string[];
}) {
  const accent = lane === "chevy" ? "text-chevy" : "text-ford";
  const dot = lane === "chevy" ? "bg-chevy" : "bg-ford";
  const wash =
    lane === "chevy"
      ? "bg-[radial-gradient(120%_120%_at_0%_0%,hsl(var(--chevy)/0.22),transparent_60%)]"
      : "bg-[radial-gradient(120%_120%_at_100%_0%,hsl(var(--ford)/0.24),transparent_60%)]";
  return (
    <Link
      href={href}
      className={cn(
        "group relative flex min-h-[15rem] flex-col justify-between overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] p-6 transition-all duration-500 ease-smooth hover:-translate-y-1 hover:border-white/20",
        wash,
      )}
    >
      <div>
        <span className={cn("inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em]", accent)}>
          <span className={cn("h-2 w-2 rounded-full", dot)} />
          {tagline}
        </span>
        <h3 className="mt-3 font-display text-5xl font-bold uppercase leading-[0.9] text-white">{name}</h3>
      </div>
      <div>
        <div className="flex flex-wrap gap-2">
          {gens.map((g) => (
            <span key={g} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/80">
              {g}
            </span>
          ))}
        </div>
        <span className={cn("mt-5 inline-flex items-center gap-2 text-sm font-semibold", accent)}>
          Shop all {name}
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 transition-transform duration-500 ease-smooth group-hover:translate-x-1">
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </span>
      </div>
    </Link>
  );
}
