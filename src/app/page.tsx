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
import { SITE, CORVETTE_GENERATIONS, MUSTANG_GENERATIONS, TRADEMARK_DISCLAIMER } from "@/lib/constants";
import { slugify, cn } from "@/lib/utils";
import { YmmSelector } from "@/components/fitment/ymm-selector";
import { Reveal } from "@/components/motion/reveal";
import { VaporHeading } from "@/components/motion/vapor-heading";
import { Logo3D } from "@/components/motion/logo-3d";
import { HeroVideo } from "@/components/motion/hero-video";
import { PartCard } from "@/components/catalog/part-card";
import { listParts, getCategoriesWithCounts } from "@/lib/catalog";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * "Carbon & Torch" — a cinematic editorial landing page. Fully theme-aware:
 * dark is the signature carbon treatment; light is a premium chrome-on-paper
 * treatment (the surfaces flip through the --c-* "chrome palette" tokens whose
 * dark values equal the original hardcoded hex, so dark stays pixel-identical).
 * Everything is visible by default and eases in on scroll (reduced-motion safe).
 */
export default async function HomePage() {
  const [{ parts: featured }, categories] = await Promise.all([
    listParts({ sort: "newest", pageSize: 10 }),
    getCategoriesWithCounts(),
  ]);

  const tileDefs = [
    { name: "Performance", label: "Engine & Performance", img: "/brand/sections/cat-engine.webp", span: "lg:col-span-7 lg:row-span-2", blurb: "Intakes, exhausts, internals" },
    { name: "Wheels & Tires", label: "Wheels & Tires", img: "/brand/sections/cat-wheels.webp", span: "lg:col-span-5", blurb: "Forged, staggered, track-ready" },
    { name: "Interior", label: "Interior", img: "/brand/sections/cat-interior.webp", span: "lg:col-span-5", blurb: "Trim, seats, electronics" },
    { name: "Roofs & Tops", label: "Roofs & Tops", img: "/brand/sections/cat-body.webp", span: "lg:col-span-7", blurb: "Targa tops, T-tops, hardtops" },
  ];
  const tiles = tileDefs.map((t, i) => {
    const cat = categories.find((c) => c.name === t.name);
    return { ...t, idx: i + 1, href: cat ? `/parts/${cat.slug}` : `/parts/${slugify(t.name)}`, count: cat?.count ?? 0 };
  });

  const marque = [
    "Corvette", "Camaro", "Silverado", "Mustang", "F-150", "Bronco",
    "Stingray", "Z/28", "Raptor", "Shelby", "Blazer", "Sierra",
  ];

  const partWords = [
    "Brakes", "Suspension", "Exhaust", "Cold-Air Intake", "Headers", "Coilovers",
    "Turbo", "Camshaft", "Clutch", "Radiator", "Driveshaft", "Calipers",
  ];

  return (
    <div className="overflow-x-clip bg-[var(--c-bg)] text-[var(--c-ink)]">
      {/* ════════════════ HERO — centered · logo → headline → CTAs → fitment finder · video behind ════════════════ */}
      <section className="relative isolate flex min-h-[calc(100svh-6.5rem)] flex-col items-center justify-center overflow-hidden px-5 pb-16 pt-4 text-center md:min-h-[calc(100svh-6rem)] md:pb-12 md:pt-8 lg:min-h-[82vh]">
        <Image
          src="/brand/hero-muscle.webp"
          alt="American muscle car under studio light"
          fill
          priority
          sizes="100vw"
          className="-z-10 object-cover object-[58%_center] opacity-55 dark:opacity-70"
        />
        {/* Mobile-only cinematic clip over the poster image (same background
            layer). Loads after LCP, fades in, and self-disables on desktop,
            reduced-motion, Save-Data or slow connections. */}
        <HeroVideo
          sources={["/brand/hero/cars-studio-1.mp4", "/brand/hero/cars-studio-2.mp4"]}
          className="absolute inset-0 -z-10 size-full object-cover object-[58%_center] md:hidden"
        />
        {/* Centered vignette wash — darkens the edges so the centered stack stays
            legible over the video, while the middle lets the car breathe through. */}
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(130%_100%_at_50%_32%,rgba(238,240,244,0.5),rgba(238,240,244,0.92))] dark:bg-[radial-gradient(130%_105%_at_50%_32%,rgba(7,8,10,0.46),rgba(7,8,10,0.93))]" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-1/3 bg-gradient-to-t from-[var(--c-bg)] to-transparent" />

        <div className="mx-auto flex w-full max-w-xl flex-col items-center">
          {/* Logo — centered, larger on mobile (tilt + idle float) */}
          <div className="rise flex justify-center">
            <Logo3D className="w-[154px] md:w-[120px] lg:w-[144px]" />
          </div>

          {/* Headline — directly below the emblem (noticeably larger on mobile) */}
          <h1 className="rise mt-3 font-display font-bold uppercase leading-[0.82] tracking-[-0.01em] text-balance [animation-delay:120ms] md:mt-5">
            <span className="block text-[clamp(1.9rem,7.6vw,4.5rem)] max-md:text-[clamp(3rem,12.8vw,4.3rem)] text-[var(--c-ink)]">Built to</span>
            <span className="block text-[clamp(1.9rem,7.6vw,4.5rem)] max-md:text-[clamp(3rem,12.8vw,4.3rem)]">
              <span className="chrome-text animate-sheen">outlast</span>{" "}
              <span className="text-primary">the road.</span>
            </span>
          </h1>

          {/* Subtext — larger & more readable on mobile now the finder is hidden */}
          <p className="rise mt-3.5 max-w-sm text-pretty text-[16.5px] leading-relaxed text-[var(--c-ink-2)] [animation-delay:220ms] md:mt-4 md:max-w-md md:text-base md:leading-relaxed">
            Road-tested Chevrolet &amp; Ford parts, matched to your exact vehicle — shipped across all 50 states and worldwide.
          </p>

          {/* Go-to-action buttons.
              Mobile (finder is hidden there): shop straight by marque.
              Desktop: keep the finder-led CTAs. */}
          <div className="rise mt-5 flex w-full max-w-[320px] flex-col gap-2.5 [animation-delay:320ms] md:hidden">
            <Cta href="/parts/ford" label="Shop Ford parts" filled className="w-full justify-center" />
            <Cta href="/parts/chevrolet" label="Shop Chevrolet parts" className="w-full justify-center" />
          </div>
          <div className="rise mt-5 hidden w-full flex-col gap-2.5 [animation-delay:320ms] sm:max-w-none sm:flex-row sm:justify-center md:mt-6 md:flex md:gap-3">
            <Cta href="#find" label="Find my vehicle" filled className="w-full justify-center sm:w-auto" />
            <Cta href="/parts" label="Browse the garage" className="w-full justify-center sm:w-auto" />
          </div>

          {/* Fitment finder — kept in the DOM for the #find anchor, hidden on
              mobile (surfaced via the hero CTA / finder page there) */}
          <div
            id="find"
            className="rise mt-3.5 w-full max-w-[420px] scroll-mt-28 rounded-2xl border border-[color:var(--c-line)] bg-[var(--c-panel-92)] p-3.5 text-left shadow-soft-xl backdrop-blur-xl max-md:hidden [animation-delay:420ms] md:mt-7 md:p-4"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <p className="font-display text-sm font-bold uppercase tracking-tight text-[var(--c-ink)] md:text-base">
                Tell us what you drive
              </p>
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
                Exact fit
              </span>
            </div>
            <YmmSelector stacked className="border-0 bg-transparent p-0 shadow-none [&>div:first-child]:hidden [&_h2]:hidden" />
          </div>
        </div>
      </section>

      {/* ════════════════ 3D MARQUE MARQUEE — left→right (recessed ticker band) ════════════════ */}
      <MarqueeBand words={marque} direction="ltr" />

      {/* ════════════════ SHOP BY MARQUE — editorial carbon panels ════════════════ */}
      <section id="marques" className="scroll-mt-24 border-y border-[color:var(--c-line-2)] bg-[var(--c-bg)] py-12 md:py-20">
        <div className="container">
          <Reveal>
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="font-display font-bold uppercase leading-[0.86] tracking-tight text-balance">
                <span className="block text-[clamp(1.1rem,2.6vw,1.75rem)] tracking-[0.12em] text-[var(--c-ink-3)]">
                  Built for
                </span>
                <span className="chrome-text animate-sheen mt-2 block text-[clamp(2.75rem,8vw,5.5rem)]">
                  Chevrolet <span className="text-primary">&amp;</span> Ford
                </span>
              </h2>
              <span
                className="mx-auto mt-6 block h-px w-24 bg-gradient-to-r from-transparent via-black/25 to-transparent dark:via-white/40"
                aria-hidden
              />
              <p className="mx-auto mt-6 max-w-xl text-pretty text-base leading-relaxed text-[var(--c-ink-3)]">
                {SITE.shortName} is an independent specialist for Chevrolet and Ford parts — from
                C1–C8 Corvette to the S650 Mustang. Road-tested, verified to the trim, and shipped
                to all 50 states.
              </p>
            </div>
          </Reveal>

          <div className="mt-8 grid gap-4 md:mt-10 md:grid-cols-2 md:gap-6">
            <Reveal variant="left">
              <Lane
                name="Chevrolet"
                logo="/brand/marques/chevy-bowtie.png"
                logoAlt="Chevrolet"
                line="Corvette · Camaro · Silverado"
                desc="C1 through C8 Corvette, plus Camaro and Silverado — restoration and performance parts, verified to the trim."
                href="/parts/chevrolet"
                gens={CORVETTE_GENERATIONS.slice(-5).map((g) => `${g.code} Corvette`)}
              />
            </Reveal>
            <Reveal variant="right" delay={90}>
              <Lane
                name="Ford"
                logo="/brand/marques/ford-oval.png"
                logoAlt="Ford"
                line="Mustang · F-150 · Bronco"
                desc="Fox-body to S650 Mustang, plus F-150 and Bronco — the replacement and performance parts that bolt on and last."
                href="/parts/ford"
                gens={MUSTANG_GENERATIONS.slice(-5).map((g) => `${g.code} Mustang`)}
              />
            </Reveal>
          </div>

          <p className="mx-auto mt-10 max-w-3xl text-center text-[11px] leading-relaxed text-[var(--c-ink-3)]">
            {TRADEMARK_DISCLAIMER}
          </p>
        </div>
      </section>

      {/* ════════════════ PARTS TICKER — repeating moving-parts band ════════════════ */}
      <MarqueeBand words={partWords} direction="rtl" />

      {/* ════════════════ JUST LANDED — inventory ════════════════ */}
      {featured.length > 0 && (
        <section className="bg-[var(--c-bg-2)] py-12 text-[var(--c-ink)] md:py-20">
          <div className="container">
            <Reveal>
              <div className="mb-7 flex flex-wrap md:mb-10 items-end justify-between gap-6 max-md:flex-col max-md:items-center max-md:gap-4 max-md:text-center">
                <div className="max-md:flex max-md:flex-col max-md:items-center">
                  <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-primary max-md:hidden">
                    Fresh in the bay
                  </p>
                  <h2 className="mt-2 font-display text-[clamp(1.9rem,5vw,4rem)] font-bold uppercase leading-[0.9] tracking-tight text-[var(--c-ink)] max-md:mt-0">
                    Just landed
                  </h2>
                  <span className="title-wave mt-4 md:hidden" aria-hidden />
                </div>
                <Link
                  href="/parts"
                  className="group inline-flex items-center gap-3 text-sm font-semibold uppercase tracking-wide text-[var(--c-ink-2)] transition-colors hover:text-[var(--c-ink)]"
                >
                  Shop all parts
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--c-line)] transition-transform duration-300 ease-smooth group-hover:translate-x-1">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              </div>
            </Reveal>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
              {featured.slice(0, 10).map((p, i) => (
                <Reveal key={p.id} variant="zoom" delay={(i % 5) * 55}>
                  <PartCard part={p} priority={i < 5} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ════════════════ CATEGORY BENTO — curated ════════════════ */}
      <section className="carbon-weave relative pt-8 pb-12 md:pt-12 md:pb-20">
        <div className="container">
          <Reveal>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-5 max-md:flex-col max-md:items-center max-md:gap-4 max-md:text-center md:mb-9">
              <div className="max-md:flex max-md:flex-col max-md:items-center">
                <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.3em] text-primary max-md:hidden">
                  <span className="h-px w-8 bg-primary/60" />
                  Shop by category
                </span>
                <h2 className="mt-3 max-w-2xl font-display text-[clamp(1.9rem,5vw,4rem)] font-bold uppercase leading-[0.9] tracking-tight text-balance text-[var(--c-ink)] max-md:mt-0">
                  Everything your <span className="text-primary">build</span> needs
                </h2>
                <span className="title-wave mt-4 md:hidden" aria-hidden />
              </div>
              <Link
                href="/parts"
                className="group inline-flex items-center gap-3 text-sm font-semibold uppercase tracking-wide text-[var(--c-ink-2)] transition-colors hover:text-[var(--c-ink)]"
              >
                All categories
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--c-line)] transition-transform duration-300 ease-smooth group-hover:translate-x-1 group-hover:border-primary/50">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </div>
          </Reveal>

          {/* MOBILE: premium auto-scrolling (left→right) category carousel.
              Cards are rendered twice inside the track for a seamless loop. */}
          <Reveal className="md:hidden">
            <div className="relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_5%,black_95%,transparent)]">
              <div className="marquee-track marquee-track--ltr gap-3.5">
                {[...tiles, ...tiles].map((t, i) => (
                  <Link
                    key={`${t.name}-${i}`}
                    href={t.href}
                    aria-hidden={i >= tiles.length}
                    tabIndex={i >= tiles.length ? -1 : undefined}
                    className="group relative block h-56 w-60 shrink-0 overflow-hidden rounded-2xl ring-1 ring-black/10 transition-transform duration-300 ease-smooth active:scale-[0.98] dark:ring-white/10"
                  >
                    <Image
                      src={t.img}
                      alt={t.label}
                      fill
                      sizes="240px"
                      className="object-cover transition-transform duration-[900ms] ease-smooth group-active:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/5" />
                    <span className="absolute left-4 top-3.5 font-display text-sm font-bold tabular-nums text-white/55">
                      {String(t.idx).padStart(2, "0")}
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-4">
                      <span className="mb-2.5 block h-0.5 w-9 rounded-full bg-primary" />
                      <h3 className="font-display text-xl font-bold uppercase leading-tight text-white">
                        {t.label}
                      </h3>
                      <p className="mt-1 text-xs text-white/65">
                        {t.blurb}
                        {t.count > 0 && <span className="text-white/40"> · {t.count} in stock</span>}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </Reveal>

          {/* DESKTOP: curated bento grid (unchanged) */}
          <div className="hidden auto-rows-[190px] grid-cols-2 gap-3 md:grid md:gap-4 lg:auto-rows-[230px] lg:grid-cols-12">
            {tiles.map((t, i) => (
              <Reveal key={t.name} variant="zoom" delay={(i % 4) * 80} className={cn("group relative", t.span)}>
                <Link href={t.href} className="relative block h-full overflow-hidden rounded-2xl ring-1 ring-black/10 transition-[ring-color] duration-300 hover:ring-primary/40 dark:ring-white/10">
                  <Image
                    src={t.img}
                    alt={t.label}
                    fill
                    sizes="(max-width:1024px) 50vw, 40vw"
                    className="object-cover transition-transform duration-[900ms] ease-smooth group-hover:scale-105"
                  />
                  {/* photo cards keep a dark scrim for legible white type in both themes */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/5" />
                  <span className="absolute left-5 top-4 font-display text-sm font-bold tabular-nums text-white/55">
                    {String(t.idx).padStart(2, "0")}
                  </span>
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5">
                    <div>
                      <h3 className="font-display text-xl font-bold uppercase leading-tight text-white md:text-2xl">
                        {t.label}
                      </h3>
                      <p className="mt-1 text-xs text-white/65">
                        {t.blurb}
                        {t.count > 0 && <span className="text-white/40"> · {t.count} in stock</span>}
                      </p>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-black transition-transform duration-300 ease-smooth group-hover:-translate-y-1 group-hover:rotate-12">
                      <ArrowUpRight className="h-5 w-5" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════ PROMISE — why strip (distinct field) ════════════════ */}
      <section className="relative isolate overflow-hidden border-y border-[color:var(--c-line)] py-12 md:py-20">
        {/* distinct field: light graphite-paper in light mode, graphite in dark */}
        <div className="absolute inset-0 -z-20 bg-[linear-gradient(180deg,#eef0f4_0%,#e6e8ed_60%,#e1e3e9_100%)] dark:bg-[linear-gradient(180deg,#121419_0%,#0b0c10_60%,#0a0b0d_100%)]" />
        <div className="carbon-weave pointer-events-none absolute inset-0 -z-10 opacity-70" aria-hidden />
        <div className="pointer-events-none absolute -right-24 -top-24 -z-10 h-[460px] w-[460px] rounded-full bg-primary/10 blur-[150px]" aria-hidden />
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-black/15 to-transparent dark:via-white/20" aria-hidden />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-px bg-gradient-to-r from-transparent via-black/10 to-transparent dark:via-white/10" aria-hidden />

        <div className="container">
          <div className="grid gap-9 lg:grid-cols-[1.1fr_1.3fr] lg:items-center">
            <Reveal variant="left" className="max-md:text-center">
              <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.3em] text-primary max-md:hidden">
                <span className="h-px w-8 bg-primary/60" />
                The AMP standard
              </span>
              <h2 className="mt-4 font-display text-[clamp(1.75rem,4.5vw,3.5rem)] font-bold uppercase leading-[0.92] tracking-tight text-balance text-[var(--c-ink)] max-md:mt-0">
                A specialist,<br />not a warehouse
              </h2>
              <span className="title-wave mt-4 md:hidden" aria-hidden />
              <p className="mt-5 max-w-md text-base leading-relaxed text-[var(--c-ink-2)] max-md:mx-auto max-md:mt-5 max-md:text-justify">
                Two marques, done right. Every part is inspected, road-tested where we can, and
                matched to the exact year, make and model it fits — so you order once and bolt it
                on. No cross-reference roulette.
              </p>
              <Cta href="/parts" label="See the catalog" className="mt-8" />
            </Reveal>
            <Reveal variant="right" delay={120}>
              <ul className="grid gap-px overflow-hidden rounded-[1.75rem] border border-black/[0.08] bg-black/[0.05] shadow-[0_30px_70px_-50px_rgba(0,0,0,0.35)] dark:border-white/12 dark:bg-white/10 dark:shadow-[0_40px_90px_-50px_rgba(0,0,0,0.9)] sm:grid-cols-2">
                {WHY.map((w) => (
                  <li
                    key={w.title}
                    className="group/why relative bg-white p-7 transition-colors duration-300 hover:bg-neutral-50 dark:bg-[#0d1014]/95 dark:hover:bg-[#13171d]"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/12 text-primary ring-1 ring-inset ring-primary/20 shadow-[inset_0_1px_0_0_hsl(0_0%_100%/0.06)] transition-transform duration-300 ease-smooth group-hover/why:scale-105">
                      <w.icon className="h-5 w-5" strokeWidth={1.75} />
                    </span>
                    <p className="mt-5 font-display text-base font-bold uppercase tracking-tight text-[var(--c-ink)]">
                      {w.title}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--c-ink-3)]">{w.sub}</p>
                    <span className="mt-4 block h-px w-8 bg-primary/40 transition-all duration-300 ease-smooth group-hover/why:w-16 group-hover/why:bg-primary/70" />
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ════════════════ CLOSING CTA ════════════════ */}
      <section className="relative overflow-hidden border-t border-[color:var(--c-line-2)]">
        <Image
          src="/brand/hero-muscle.webp"
          alt=""
          fill
          sizes="100vw"
          className="-z-10 object-cover object-center opacity-20 dark:opacity-25"
        />
        <div className="absolute inset-0 -z-10 bg-[var(--c-bg-85)]" />
        {/* warm torch core + a cold vapour backlight above it */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/25 blur-[120px]" />
        <div className="pointer-events-none absolute left-1/2 top-[34%] -z-10 h-56 w-[62%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(60%_100%_at_50%_50%,hsl(205_40%_80%/0.14),transparent_72%)] blur-2xl" />
        <div className="container flex flex-col items-center gap-6 py-14 text-center md:gap-7 md:py-24">
          <Reveal>
            <VaporHeading
              className="text-[clamp(2.2rem,7vw,6rem)]"
              lines={[
                [{ text: "Know what you" }],
                [{ text: "drive.", accent: true }, { text: " Shop in minutes." }],
              ]}
            />
          </Reveal>
          <p className="max-w-lg text-base leading-relaxed text-[var(--c-ink-2)]">
            Tell us your year, make and model once — {SITE.shortName} shows only the parts that fit,
            and ships them to all 50 states.
          </p>
          <Cta href="#find" label="Find my vehicle" filled />
        </div>
      </section>

      {/* ════════════════ PARTS TICKER — repeats into the footer (no light seam) ════════════════ */}
      <MarqueeBand words={partWords} direction="ltr" />
    </div>
  );
}

/* ───────────────────────── pieces ───────────────────────── */

function MarqueeBand({
  words,
  direction = "ltr",
}: {
  words: string[];
  direction?: "ltr" | "rtl";
}) {
  return (
    <div className="marquee-3d relative overflow-hidden border-y border-black/10 bg-[#e2e4e9] py-7 shadow-[inset_0_14px_30px_-18px_rgba(0,0,0,0.14),inset_0_-14px_30px_-18px_rgba(0,0,0,0.14)] dark:border-white/10 dark:bg-[#060708] dark:shadow-[inset_0_14px_30px_-18px_rgba(0,0,0,0.9),inset_0_-14px_30px_-18px_rgba(0,0,0,0.9)] md:py-12">
      {/* faint torch underglow so the strip reads as its own layer */}
      <div
        className="pointer-events-none absolute inset-0 -z-0 bg-[radial-gradient(60%_120%_at_50%_120%,hsl(var(--primary)/0.12),transparent_70%)]"
        aria-hidden
      />
      <div className="marquee-stage">
        <div
          className={cn(
            "marquee-track gap-8 md:gap-14",
            direction === "ltr" && "marquee-track--ltr",
          )}
          aria-hidden
        >
          {[...words, ...words].map((w, i) => (
            <span
              key={i}
              className={cn(
                "marquee-word shrink-0 font-display text-5xl font-bold uppercase leading-none tracking-tight md:text-7xl",
                i % 5 === 2 ? "text-primary/80" : "text-outline",
              )}
            >
              {w}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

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
        "group inline-flex items-center gap-2.5 rounded-full py-2.5 pl-6 pr-2.5 text-sm font-semibold uppercase tracking-wide transition-transform duration-300 ease-smooth active:scale-[0.98]",
        filled
          ? "bg-primary text-primary-foreground torch-glow"
          : "border border-black/20 text-[var(--c-ink)] hover:bg-black/[0.05] dark:border-white/25 dark:text-white dark:hover:bg-white/10",
        className,
      )}
    >
      {label}
      <span
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-full transition-transform duration-300 ease-smooth group-hover:translate-x-0.5 group-hover:-translate-y-0.5",
          filled ? "bg-primary-foreground/20" : "bg-black/[0.06] dark:bg-white/10",
        )}
      >
        <ArrowUpRight className="h-4 w-4" strokeWidth={2.25} />
      </span>
    </Link>
  );
}

function Lane({
  name,
  logo,
  logoAlt,
  line,
  desc,
  href,
  gens,
}: {
  name: string;
  logo: string;
  logoAlt: string;
  line: string;
  desc: string;
  href: string;
  gens: string[];
}) {
  return (
    <Link
      href={href}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[color:var(--c-line)] bg-[var(--c-panel)] p-7 transition-colors duration-300 ease-smooth hover:border-primary/30 hover:bg-[var(--c-panel-2)] dark:hover:border-white/20 dark:hover:bg-[#12151b] md:p-9"
    >
      {/* Big marque logo + name (real logo = the only color; no washes). */}
      <div className="flex items-center gap-5">
        <Image
          src={logo}
          alt={logoAlt}
          width={260}
          height={120}
          className="h-14 w-auto shrink-0 object-contain drop-shadow-[0_6px_18px_rgba(0,0,0,0.25)] transition-transform duration-300 ease-smooth group-hover:scale-[1.04] dark:drop-shadow-[0_6px_18px_rgba(0,0,0,0.6)] md:h-20"
        />
        <div className="min-w-0">
          <h3 className="font-display text-3xl font-bold uppercase leading-none tracking-tight text-[var(--c-ink)] md:text-[2.75rem]">
            {name}
          </h3>
          <span className="mt-2 block text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--c-ink-3)]">
            {line}
          </span>
        </div>
      </div>

      <p className="mt-6 max-w-md text-sm leading-relaxed text-[var(--c-ink-2)]">{desc}</p>

      <div className="mt-6">
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--c-ink-3)]">
          Browse by generation
        </span>
        <div className="mt-3 flex flex-wrap gap-2">
          {gens.map((g) => (
            <span
              key={g}
              className="rounded-md border border-[color:var(--c-line)] bg-[var(--c-fill)] px-3 py-1.5 text-xs font-medium text-[var(--c-ink-2)] transition-colors group-hover:border-primary/30 dark:group-hover:border-white/20"
            >
              {g}
            </span>
          ))}
        </div>
      </div>

      <span className="mt-auto inline-flex items-center gap-2.5 pt-7 text-sm font-semibold uppercase tracking-wide text-[var(--c-ink)]">
        Shop all {name}
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--c-fill-2)] transition-all duration-300 ease-smooth group-hover:translate-x-1 group-hover:bg-primary">
          <ArrowRight className="h-4 w-4" />
        </span>
      </span>
    </Link>
  );
}
