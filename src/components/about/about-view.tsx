import Image from "next/image";
import Link from "next/link";
import {
  ShieldCheck,
  Wrench,
  MapPin,
  Car,
  ArrowUpRight,
  ArrowRight,
  Check,
  BadgeCheck,
  Truck,
  PackageCheck,
  History,
  Boxes,
} from "lucide-react";
import { SITE, FORD_MODELS, TRADEMARK_DISCLAIMER } from "@/lib/constants";

/** Corvette is the whole Chevrolet side of the catalog, so its card lists trims, not models. */
const CORVETTE_TRIMS = ["Stingray", "Z51", "Grand Sport", "Z06", "ZR1"] as const;
import type { GenerationSummary } from "@/lib/fitment-pages";
import { SectionHeading } from "@/components/layout/page-header";
import { Reveal } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";

const STATS = [
  { big: "6+", label: "Years supplying road-tested Corvette & Ford parts" },
  { big: "50", label: "States we ship to — every order tracked" },
  { big: "100%", label: "Verified fitment — every part, by year · make · model" },
  { big: "2", label: "American marques — Corvette & Ford" },
];

const RELIABILITY = [
  {
    icon: History,
    title: "6+ years in business",
    body: "A specialist supplier with a real track record — not a pop-up storefront that disappears after the sale.",
  },
  {
    icon: Truck,
    title: "Timely delivery",
    body: "Orders ship fast and leave with tracking — flat-rate to all 50 states, arriving when we say they will.",
  },
  {
    icon: Boxes,
    title: "Constant supply",
    body: "Deep, continually replenished stock. We list what we can actually ship — no dead listings, no back-order roulette.",
  },
  {
    icon: MapPin,
    title: "All 50 states + international",
    body: "The US is our home market — coast to coast, every order tracked. We ship internationally on request, too.",
  },
];

const VALUES = [
  {
    icon: BadgeCheck,
    title: "Quality you can trust",
    body: "We sell premium, road-tested parts and stand behind them with a straightforward return and warranty process — no runaround.",
  },
  {
    icon: ShieldCheck,
    title: "Independent & honest",
    body: "An independent retailer — not affiliated with, sponsored by, or endorsed by General Motors or Ford. We use vehicle names only to tell you what a part fits.",
  },
  {
    icon: Truck,
    title: "Shipped nationwide & worldwide",
    body: "Orders leave with tracking and ship across all 50 states at a flat rate. Need it shipped abroad? Ask us and we'll arrange it.",
  },
];

export function AboutView({
  corvetteGens,
  mustangGens,
}: {
  corvetteGens: GenerationSummary[];
  mustangGens: GenerationSummary[];
}) {
  return (
    <div>
      {/* ── Hero — cinematic dark cover (reads premium in both themes) ── */}
      <section className="relative isolate overflow-hidden bg-[#0a0b0d] text-white">
        <Image
          src="/brand/sections/about-workshop.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-40"
        />
        {/* Legibility + brand wash */}
        <div className="absolute inset-0 bg-[linear-gradient(105deg,#0a0b0d_8%,rgba(10,11,13,0.82)_46%,rgba(10,11,13,0.35)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0a0b0d] to-transparent" />
        <div className="pointer-events-none absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-primary/25 blur-[120px]" />

        <div className="container relative py-20 md:py-28 lg:py-32">
          <Reveal>
            {/* Mobile drops the red kicker (looked AI-templated); kept on md+. */}
            <p className="inline-flex items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.34em] text-primary max-md:hidden">
              <span className="h-px w-7 bg-primary/70" />
              Who we are
            </p>
            <h1 className="mt-5 max-w-3xl font-display text-[clamp(2.6rem,8vw,5.5rem)] font-bold uppercase leading-[0.92] tracking-tight [text-wrap:balance] max-md:mx-auto max-md:text-center">
              <span className="chrome-text animate-sheen block">Know the car.</span>
              <span className="block text-primary">Nail the fit.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-white/70 max-md:mx-auto max-md:text-justify md:text-lg">
              {SITE.name} is an independent specialist in road-tested Corvette and Ford parts —
              built around getting the fitment right the first time.
            </p>
            <div className="mt-8 flex flex-wrap gap-3 max-md:justify-center">
              <Link
                href="/#find"
                className="group inline-flex items-center gap-3 rounded-full bg-primary py-3 pl-6 pr-2.5 text-sm font-semibold text-primary-foreground shadow-[0_16px_44px_-16px_hsl(var(--primary)/0.9)] transition-transform duration-300 ease-smooth hover:-translate-y-px active:scale-[0.98]"
              >
                Find my vehicle
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/20 transition-transform duration-300 ease-smooth group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </Link>
              <Link
                href="/parts"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:border-white/30 hover:bg-white/10"
              >
                Browse all parts
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Proof strip — honest, verifiable facts ── */}
      <section className="border-b border-border bg-card/40">
        <div className="container grid grid-cols-2 gap-px overflow-hidden lg:grid-cols-4">
          {STATS.map((s, i) => (
            <Reveal key={s.big} delay={(i % 4) * 70}>
              <div className="flex h-full flex-col gap-1.5 px-4 py-7 max-md:items-center max-md:text-center md:px-6">
                <span className="font-display text-3xl font-bold uppercase tabular-nums tracking-tight text-foreground md:text-4xl">
                  {s.big}
                </span>
                <span className="text-xs leading-relaxed text-muted-foreground md:text-[13px]">
                  {s.label}
                </span>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Our story — company narrative + reliability pillars ── */}
      <section className="container py-14 md:py-20">
        <div className="grid gap-10 lg:grid-cols-[1fr_0.9fr] lg:items-start lg:gap-14">
          <Reveal>
            <p className="mb-3 inline-flex items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.3em] text-primary max-md:hidden">
              <span className="h-px w-6 bg-primary/60" /> Our story
            </p>
            <h2 className="max-w-xl font-display text-[clamp(1.75rem,4.5vw,3rem)] font-bold uppercase leading-[1.02] tracking-tight [text-wrap:balance] max-md:mx-auto max-md:text-center">
              Six years of parts that <span className="text-primary">show up</span> — and fit.
            </h2>
            <span className="title-wave mt-5 md:hidden" aria-hidden />
            <div className="mt-5 max-w-xl space-y-4 text-sm leading-relaxed text-muted-foreground max-md:text-justify md:text-base">
              <p>
                {SITE.name} has spent{" "}
                <strong className="font-semibold text-foreground">over six years</strong> doing one thing
                well: getting road-tested Corvette and Ford parts to owners and builders across the
                country, matched to the exact vehicle they drive. What began as a specialist&apos;s
                obsession with fitment grew into a dependable supply line serving all fifty states.
              </p>
              <p>
                We keep the catalog deep and{" "}
                <strong className="font-semibold text-foreground">in stock</strong> — never padded with
                listings we can&apos;t ship. Orders move quickly, leave with tracking, and arrive when we
                say they will. No drop-ship roulette, no vanishing back-orders — just a steady, honest
                supply of the parts people actually need to keep their muscle on the road.
              </p>
            </div>
          </Reveal>

          <Reveal delay={90}>
            <div className="grid gap-3 sm:grid-cols-2">
              {RELIABILITY.map((r) => (
                <div
                  key={r.title}
                  className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-soft transition-colors duration-300 ease-smooth hover:border-primary/35 max-md:active:scale-[0.98]"
                >
                  <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
                    <r.icon className="h-5 w-5" />
                  </span>
                  <p className="font-display text-sm font-bold uppercase tracking-tight">{r.title}</p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground max-md:text-justify">{r.body}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Who we build for ── */}
      <section className="container border-t border-border py-14 md:py-20">
        <Reveal>
          <p className="mb-3 inline-flex items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.3em] text-primary max-md:hidden">
            <span className="h-px w-6 bg-primary/60" /> The specialty
          </p>
          <h2 className="max-w-3xl font-display text-[clamp(1.75rem,4.5vw,3rem)] font-bold uppercase leading-[1.02] tracking-tight [text-wrap:balance] max-md:mx-auto max-md:text-center">
            Two families. Covered properly.
          </h2>
          <span className="title-wave mt-5 md:hidden" aria-hidden />
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground max-md:text-justify md:text-base">
            We don&apos;t try to stock everything for everyone. We curate quality, road-tested parts
            for the two American vehicle families enthusiasts and owners actually drive — and we
            verify how each one fits.
          </p>
        </Reveal>

        <div className="mt-9 grid gap-4 lg:grid-cols-2">
          <MarqueCard
            lane="chevy"
            name="Corvette"
            blurb="Stingray, Grand Sport, Z06 and ZR1 — restoration and performance parts by generation."
            models={CORVETTE_TRIMS}
            genHref="/corvette"
            genLabel="Corvette by generation"
            gens={corvetteGens}
            allHref="/parts/corvette"
          />
          <MarqueCard
            lane="ford"
            name="Ford"
            blurb="Mustang, F-150, Bronco and the full Ford lineup."
            models={FORD_MODELS}
            genHref="/mustang"
            genLabel="Mustang by generation"
            gens={mustangGens}
            allHref="/parts/ford"
          />
        </div>
      </section>

      {/* ── Fitment, not guesswork — the core promise ── */}
      <section className="relative isolate overflow-hidden border-y border-border bg-[linear-gradient(180deg,#121419,#0b0c10,#0a0b0d)] text-white dark:bg-[linear-gradient(180deg,#121419,#0b0c10,#0a0b0d)]">
        <div className="carbon-weave pointer-events-none absolute inset-0 opacity-60" />
        <div className="pointer-events-none absolute right-0 top-0 h-80 w-80 rounded-full bg-primary/15 blur-[130px]" />
        <div className="container relative grid gap-10 py-14 md:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <Reveal>
            <p className="mb-3 inline-flex items-center gap-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.3em] text-primary max-md:hidden">
              <span className="h-px w-6 bg-primary/60" /> The AMP standard
            </p>
            <h2 className="max-w-xl font-display text-[clamp(1.75rem,4.5vw,3rem)] font-bold uppercase leading-[1.02] tracking-tight max-md:mx-auto max-md:text-center">
              Fitment, not guesswork.
            </h2>
            <span className="title-wave mt-5 md:hidden" aria-hidden />
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/70 max-md:text-justify md:text-base">
              Buying the wrong part is the most frustrating thing in this hobby. Every part we list
              carries verified fitment by year, make and model — and, where it matters, engine and
              trim — so you can confirm it fits before you buy.
            </p>
            <ul className="mt-6 space-y-2.5">
              {[
                "Filter the whole catalog to your exact car or truck",
                "Engine & trim called out where fitment actually depends on it",
                "A visible fitment table on every product — confirm before you buy",
              ].map((t) => (
                <li key={t} className="flex items-start gap-3 text-sm text-white/85">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary ring-1 ring-primary/30">
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
            <Link
              href="/#find"
              className="group mt-8 inline-flex items-center gap-3 rounded-full bg-primary py-2.5 pl-6 pr-2.5 text-sm font-semibold text-primary-foreground shadow-[0_14px_40px_-16px_hsl(var(--primary)/0.85)] transition-transform duration-300 ease-smooth hover:-translate-y-px active:scale-[0.98]"
            >
              Match parts to my vehicle
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/20 transition-transform duration-300 ease-smooth group-hover:translate-x-0.5">
                <ArrowRight className="h-4 w-4" />
              </span>
            </Link>
          </Reveal>

          {/* Stylized YMM confidence panel (decorative, on-brand) */}
          <Reveal delay={90}>
            <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.03] p-1.5 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)] backdrop-blur-sm">
              <div className="rounded-[calc(1.75rem-0.375rem)] bg-[#0e1116] p-5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold uppercase tracking-[0.14em] text-white/80">
                    Tell us what you drive
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-400 ring-1 ring-emerald-500/30">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Exact fit
                  </span>
                </div>
                <div className="mt-4 space-y-2.5">
                  {["2022 Chevrolet Corvette", "Stingray · 6.2L V8", "Confirmed — 50 parts fit"].map(
                    (row, idx) => (
                      <div
                        key={row}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-sm",
                          idx === 2
                            ? "border-primary/30 bg-primary/10 text-white"
                            : "border-white/10 bg-white/[0.03] text-white/70",
                        )}
                      >
                        {idx === 2 ? (
                          <PackageCheck className="h-4 w-4 shrink-0 text-primary" />
                        ) : (
                          <Car className="h-4 w-4 shrink-0 text-white/50" />
                        )}
                        <span className={idx === 2 ? "font-semibold" : ""}>{row}</span>
                      </div>
                    ),
                  )}
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Values ── */}
      <section className="container py-14 md:py-20">
        <Reveal>
          <SectionHeading className="max-md:justify-center">What you can count on</SectionHeading>
        </Reveal>
        <span className="title-wave mt-4 md:hidden" aria-hidden />
        <div className="mt-7 grid gap-4 md:grid-cols-3">
          {VALUES.map((v, i) => (
            <Reveal key={v.title} delay={(i % 3) * 80}>
              <article className="group flex h-full flex-col rounded-2xl border border-border bg-card p-6 shadow-soft transition-all duration-300 ease-smooth hover:-translate-y-1 hover:border-primary/40 hover:shadow-soft-lg max-md:active:scale-[0.98]">
                <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
                  <v.icon className="h-5 w-5" />
                </span>
                <h3 className="font-display text-lg font-bold uppercase tracking-tight">{v.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground max-md:text-justify">{v.body}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Closing CTA — dark torch band ── */}
      <section className="relative isolate overflow-hidden border-t border-border bg-[#0a0b0d] text-white">
        <div className="carbon-weave pointer-events-none absolute inset-0 opacity-50" />
        <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[36rem] -translate-x-1/2 rounded-full bg-primary/20 blur-[120px]" />
        <div className="container relative flex flex-col items-center gap-6 py-16 text-center md:py-24">
          <Reveal>
            <Wrench className="mx-auto mb-2 h-8 w-8 text-primary" />
            <h2 className="font-display text-[clamp(1.9rem,6vw,3.5rem)] font-bold uppercase leading-[0.98] tracking-tight [text-wrap:balance]">
              Find the parts that fit <span className="text-primary">your</span> build.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-white/70 md:text-base">
              Pick your vehicle once and we&apos;ll keep it in your garage — every page then shows
              whether a part fits.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                href="/#find"
                className="group inline-flex items-center gap-3 rounded-full bg-primary py-3 pl-6 pr-2.5 text-sm font-semibold text-primary-foreground shadow-[0_16px_44px_-16px_hsl(var(--primary)/0.9)] transition-transform duration-300 ease-smooth hover:-translate-y-px active:scale-[0.98]"
              >
                Find my vehicle
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/20 transition-transform duration-300 ease-smooth group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-6 py-3 text-sm font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/10"
              >
                Get in touch
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Non-affiliation disclaimer */}
      <div className="container py-8">
        <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">{TRADEMARK_DISCLAIMER}</p>
      </div>
    </div>
  );
}

function MarqueCard({
  lane,
  name,
  blurb,
  models,
  genHref,
  genLabel,
  gens,
  allHref,
}: {
  lane: "chevy" | "ford";
  name: string;
  blurb: string;
  models: readonly string[];
  genHref: string;
  genLabel: string;
  gens: GenerationSummary[];
  allHref: string;
}) {
  const laneDot = lane === "chevy" ? "bg-chevy" : "bg-ford";
  const laneText = lane === "chevy" ? "text-chevy" : "text-ford";
  const laneWash = lane === "chevy" ? "bg-chevy-wash" : "bg-ford-wash";

  return (
    <div className={cn("relative overflow-hidden rounded-[1.75rem] border border-border p-1.5 shadow-soft", laneWash)}>
      <div className="flex h-full flex-col rounded-[calc(1.75rem-0.375rem)] bg-card/80 p-6 backdrop-blur-sm md:p-7">
        <div className="flex items-center justify-between gap-3">
          <span className={cn("inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em]", laneText)}>
            <span className={cn("h-1.5 w-1.5 rounded-full", laneDot)} />
            {name}
          </span>
          <Link
            href={allHref}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary transition-transform hover:translate-x-0.5"
          >
            Shop all {name} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{blurb}</p>

        {/* Models */}
        <div className="mt-5 flex flex-wrap gap-1.5">
          {models.slice(0, 9).map((m) => (
            <span
              key={m}
              className="rounded-md border border-border bg-background/60 px-2.5 py-1 text-[12px] font-medium text-foreground/80"
            >
              {m}
            </span>
          ))}
        </div>

        {/* Generations */}
        <div className="mt-6 border-t border-border pt-5">
          <p className="mb-3 flex items-center gap-2 font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 text-primary" />
            {genLabel}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {gens.map((g) => (
              <Link
                key={g.slug}
                href={`${genHref}/${g.slug}`}
                title={`${g.label} (${g.years})`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-foreground/80 transition-colors hover:border-primary/50 hover:text-primary"
              >
                {g.code}
                {g.count > 0 && <span className="text-[10px] font-normal text-muted-foreground">{g.count}</span>}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
