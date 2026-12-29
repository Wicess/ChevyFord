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
 * "Carbon & Torch" — a cinematic, dark-dominant editorial homepage. Full-bleed
 * bands (no floating-card monotony), oversized condensed display type, a
 * split-screen marque moment, a marque marquee, an asymmetric category bento,
 * and the live inventory. Torch red is the live wire; chrome + carbon carry the
 * rest. Everything eases in on scroll (visible by default; reduced-motion safe).
 */
export default async function HomePage() {
  const [{ parts: featured }, categories] = await Promise.all([
    listParts({ sort: "newest", pageSize: 8 }),
    getCategoriesWithCounts(),
  ]);

  const tileDefs = [
    { name: "Performance", label: "Engine & Performance", img: "/brand/sections/cat-engine.webp", span: "lg:col-span-7 lg:row-span-2" },
    { name: "Wheels & Tires", label: "Wheels & Tires", img: "/brand/sections/cat-wheels.webp", span: "lg:col-span-5" },
    { name: "Interior", label: "Interior", img: "/brand/sections/cat-interior.webp", span: "lg:col-span-5" },
    { name: "Body & Exterior", label: "Body & Exterior", img: "/brand/sections/cat-body.webp", span: "lg:col-span-7" },
  ];
  const tiles = tileDefs.map((t) => {
    const cat = categories.find((c) => c.name === t.name);
    return { ...t, href: cat ? `/parts/${cat.slug}` : `/parts/${slugify(t.name)}`, count: cat?.count ?? 0 };
  });

  const marque = [
    "Corvette", "Camaro", "Silverado", "Mustang", "F-150", "Bronco",
    "Stingray", "Z/28", "Raptor", "Shelby GT", "Blazer", "Explorer",
  ];

  return (
    <div className="bg-[#0a0b0d] text-white">
      {/* ════════════════ HERO — full-bleed cinematic ════════════════ */}
      <section className="relative isolate flex min-h-[600px] items-end overflow-hidden md:min-h-[740px] lg:min-h-[800px]">
        <Image
          src="/brand/hero-muscle.webp"
          alt="American muscle car detailed under studio light"
          fill
          priority
          sizes="100vw"
          className="-z-10 object-cover object-[64%_center]"
        />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,#06070a_8%,rgba(6,7,10,0.82)_42%,rgba(6,7,10,0.15)_78%,rgba(6,7,10,0.55)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-gradient-to-t from-[#0a0b0d] to-transparent" />

        {/* rotated editorial side label */}
        <span className="pointer-events-none absolute right-5 top-1/2 hidden -translate-y-1/2 rotate-90 text-[11px] font-semibold uppercase tracking-[0.5em] text-white/40 lg:block">
          Chevrolet × Ford · Road-tested
        </span>

        <div className="container relative z-10 pb-28 pt-28 md:pb-36">
          <div className="max-w-4xl">
            <span className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-white/80 backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-chevy" />
              <span className="h-1.5 w-1.5 rounded-full bg-ford" />
              Verified-fitment parts, no mystery boxes
            </span>

            <h1 className="mt-7 font-display font-bold uppercase leading-[0.82] tracking-[-0.01em]">
              <span className="block text-[clamp(3.25rem,11vw,9rem)] text-white">Built to</span>
              <span className="block text-[clamp(3.25rem,11vw,9rem)]">
                <span className="chrome-text animate-sheen">outlast</span>{" "}
                <span className="text-primary">the road.</span>
              </span>
            </h1>

            <p className="mt-7 max-w-xl text-pretty text-base leading-relaxed text-white/70 md:text-lg">
              {BRAND_PROMISE} Road-tested performance &amp; restoration parts for Corvette,
              Camaro, Silverado, Mustang &amp; F-150 — matched to your exact vehicle, shipped to
              all 50 states.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Cta href="#find" label="Find my vehicle" filled />
              <Cta href="/parts" label="Browse the garage" />
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════ FITMENT BAR — floats over hero ════════════════ */}
      <section id="find" className="relative z-20 scroll-mt-24">
        <div className="container -mt-16 md:-mt-20">
          <Reveal>
            <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#111318]/95 p-5 shadow-soft-xl backdrop-blur-xl md:p-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-lg font-bold uppercase tracking-tight text-white md:text-xl">
                  Tell us what you drive
                </p>
                <p className="text-xs text-white/55">
                  Year · Make · Model — we only show parts that bolt on.
                </p>
              </div>
              <YmmSelector className="dark border-0 bg-transparent p-0 shadow-none [&_h2]:hidden" />
            </div>
          </Reveal>
        </div>
      </section>

      {/* ════════════════ MARQUE MARQUEE ════════════════ */}
      <div className="relative overflow-hidden border-y border-white/5 py-8 md:py-10">
        <div className="marquee-track gap-8 md:gap-12" aria-hidden>
          {[...marque, ...marque].map((m, i) => (
            <span
              key={i}
              className="text-outline shrink-0 font-display text-4xl font-bold uppercase leading-none tracking-tight md:text-6xl"
            >
              {m}
            </span>
          ))}
        </div>
      </div>

      {/* ════════════════ PICK YOUR LANE — split screen ════════════════ */}
      <section className="relative">
        <div className="mx-auto max-w-[1760px]">
          <Reveal>
            <div className="grid gap-px overflow-hidden md:grid-cols-2">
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
          </Reveal>
        </div>
      </section>

      {/* ════════════════ CATEGORY BENTO ════════════════ */}
      <section className="carbon-weave relative py-20 md:py-28">
        <div className="container">
          <Reveal>
            <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
              <h2 className="max-w-2xl font-display text-[clamp(2.25rem,5vw,4rem)] font-bold uppercase leading-[0.9] tracking-tight text-balance">
                Everything your<br />build needs
              </h2>
              <Link
                href="/parts"
                className="group inline-flex items-center gap-3 text-sm font-semibold uppercase tracking-wide text-white/70 transition-colors hover:text-white"
              >
                All categories
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 transition-transform duration-300 ease-smooth group-hover:translate-x-1">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </div>
          </Reveal>

          <div className="grid auto-rows-[200px] grid-cols-2 gap-3 md:gap-4 lg:grid-cols-12 lg:auto-rows-[220px]">
            {tiles.map((t, i) => (
              <Reveal key={t.name} variant="zoom" delay={(i % 4) * 80} className={cn("group relative", t.span)}>
                <Link href={t.href} className="relative block h-full overflow-hidden rounded-2xl ring-1 ring-white/10">
                  <Image
                    src={t.img}
                    alt={t.label}
                    fill
                    sizes="(max-width:1024px) 50vw, 40vw"
                    className="object-cover transition-transform duration-[900ms] ease-smooth group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                  <div className="absolute inset-0 flex flex-col justify-end p-5">
                    <div className="flex items-end justify-between gap-3">
                      <div>
                        <h3 className="font-display text-xl font-bold uppercase leading-tight text-white md:text-2xl">
                          {t.label}
                        </h3>
                        {t.count > 0 && <p className="mt-1 text-xs text-white/60">{t.count} parts in stock</p>}
                      </div>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-black transition-transform duration-300 ease-smooth group-hover:-translate-y-1 group-hover:rotate-12">
                        <ArrowUpRight className="h-5 w-5" />
                      </span>
                    </div>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════ JUST LANDED — inventory (light breather) ════════════════ */}
      {featured.length > 0 && (
        <section className="bg-background py-20 text-foreground md:py-28">
          <div className="container">
            <Reveal>
              <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
                <div>
                  <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-primary">
                    Fresh in the bay
                  </p>
                  <h2 className="mt-2 font-display text-[clamp(2.25rem,5vw,4rem)] font-bold uppercase leading-[0.9] tracking-tight">
                    Just landed
                  </h2>
                </div>
                <Link
                  href="/parts"
                  className="group inline-flex items-center gap-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground"
                >
                  Shop all parts
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border border-border transition-transform duration-300 ease-smooth group-hover:translate-x-1">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              </div>
            </Reveal>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {featured.slice(0, 8).map((p, i) => (
                <Reveal key={p.id} variant="zoom" delay={(i % 4) * 60}>
                  <PartCard part={p} priority={i < 4} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ════════════════ PROMISE — why strip ════════════════ */}
      <section className="relative overflow-hidden py-20 md:py-28">
        <div className="container">
          <Reveal>
            <div className="grid gap-10 lg:grid-cols-[1.1fr_1.3fr] lg:items-center">
              <div>
                <h2 className="font-display text-[clamp(2rem,4.5vw,3.5rem)] font-bold uppercase leading-[0.92] tracking-tight text-balance">
                  A specialist,<br />not a warehouse
                </h2>
                <p className="mt-5 max-w-md text-base leading-relaxed text-white/65">
                  Two marques, done right. Every part is inspected, road-tested where we can, and
                  matched to the exact year, make and model it fits — so you order once and bolt it
                  on. No cross-reference roulette.
                </p>
                <Cta href="/parts" label="See the catalog" className="mt-8" />
              </div>
              <ul className="grid gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/5 sm:grid-cols-2">
                {WHY.map((w) => (
                  <li key={w.title} className="bg-[#0c0e12] p-6 transition-colors duration-300 hover:bg-[#12151b]">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                      <w.icon className="h-5 w-5" strokeWidth={1.75} />
                    </span>
                    <p className="mt-4 font-display text-base font-bold uppercase tracking-tight text-white">
                      {w.title}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-white/55">{w.sub}</p>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ════════════════ CLOSING CTA ════════════════ */}
      <section className="relative overflow-hidden border-t border-white/5">
        <Image
          src="/brand/hero-muscle.webp"
          alt=""
          fill
          sizes="100vw"
          className="-z-10 object-cover object-center opacity-25"
        />
        <div className="absolute inset-0 -z-10 bg-[#0a0b0d]/85" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/25 blur-[120px]" />
        <div className="container flex flex-col items-center gap-7 py-24 text-center md:py-32">
          <Reveal>
            <h2 className="font-display text-[clamp(2.5rem,7vw,6rem)] font-bold uppercase leading-[0.86] tracking-tight text-white">
              Know what you<br /><span className="text-primary">drive.</span> Shop in minutes.
            </h2>
          </Reveal>
          <p className="max-w-lg text-base leading-relaxed text-white/65">
            Tell us your year, make and model once — {SITE.shortName} shows only the parts that fit,
            and ships them to all 50 states.
          </p>
          <Cta href="#find" label="Find my vehicle" filled />
        </div>
      </section>
    </div>
  );
}

/* ───────────────────────── pieces ───────────────────────── */

const WHY = [
  { icon: BadgeCheck, title: "Verified fitment", sub: "Matched to your exact year, make & model." },
  { icon: ShieldCheck, title: "Road-tested quality", sub: "Inspected, proven parts — no mystery boxes." },
  { icon: MapPin, title: "Ships all 50 states", sub: "Fast, tracked dispatch anywhere in the US." },
  { icon: Headphones, title: "Real fitment help", sub: "Talk to a human who knows the platform." },
] as const;

function Cta({
  href,
  label,
  filled = false,
  className,
}: {
  href: string;
  label: string;
  filled?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex items-center gap-3 rounded-full py-3 pl-7 pr-3 text-sm font-semibold uppercase tracking-wide transition-transform duration-300 ease-smooth active:scale-[0.98]",
        filled
          ? "bg-primary text-primary-foreground torch-glow"
          : "border border-white/25 text-white hover:bg-white/10",
        className,
      )}
    >
      {label}
      <span
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-full transition-transform duration-300 ease-smooth group-hover:translate-x-0.5 group-hover:-translate-y-0.5",
          filled ? "bg-primary-foreground/20" : "bg-white/10",
        )}
      >
        <ArrowUpRight className="h-4 w-4" strokeWidth={2.25} />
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
      ? "bg-[radial-gradient(130%_130%_at_0%_100%,hsl(var(--chevy)/0.28),transparent_55%)]"
      : "bg-[radial-gradient(130%_130%_at_100%_100%,hsl(var(--ford)/0.3),transparent_55%)]";
  return (
    <Link
      href={href}
      className={cn(
        "group relative flex min-h-[26rem] flex-col justify-between overflow-hidden bg-[#0c0e12] p-8 transition-colors duration-500 ease-smooth hover:bg-[#101319] md:min-h-[32rem] md:p-12",
        wash,
      )}
    >
      {/* giant ghost initial */}
      <span className="text-outline pointer-events-none absolute -bottom-10 -right-4 select-none font-display text-[16rem] font-bold uppercase leading-none opacity-40 transition-transform duration-700 ease-smooth group-hover:-translate-y-2 md:text-[22rem]">
        {name[0]}
      </span>

      <div className="relative">
        <span className={cn("inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.3em]", accent)}>
          <span className={cn("h-2 w-2 rounded-full", dot)} />
          {tagline}
        </span>
        <h3 className="mt-4 font-display text-[clamp(3rem,8vw,6rem)] font-bold uppercase leading-[0.85] tracking-tight text-white">
          {name}
        </h3>
      </div>

      <div className="relative">
        <div className="flex flex-wrap gap-2">
          {gens.map((g) => (
            <span key={g} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/80">
              {g}
            </span>
          ))}
        </div>
        <span className={cn("mt-6 inline-flex items-center gap-3 text-sm font-semibold uppercase tracking-wide", accent)}>
          Shop all {name}
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 transition-transform duration-500 ease-smooth group-hover:translate-x-1.5">
            <ArrowRight className="h-4 w-4" />
          </span>
        </span>
      </div>
    </Link>
  );
}
