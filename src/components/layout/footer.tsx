import Link from "next/link";
import Image from "next/image";
import { ShieldCheck, Truck, MapPin } from "lucide-react";
import { SITE, FOOTER_LINKS, TRADEMARK_DISCLAIMER, MAKES } from "@/lib/constants";
import { InstallPWA } from "@/components/pwa/install-pwa";
import { getGenerationHubLinks } from "@/lib/part-links";
import type { LinkItem } from "@/lib/part-links";

const COLUMNS: { heading: string; links: readonly { label: string; href: string }[] }[] = [
  { heading: "Shop", links: FOOTER_LINKS.shop },
  { heading: "Help", links: FOOTER_LINKS.help },
  { heading: "Legal", links: FOOTER_LINKS.legal },
];

const TRUST = [
  { icon: ShieldCheck, label: "Road-tested quality" },
  { icon: Truck, label: "$30 flat-rate shipping" },
  { icon: MapPin, label: "Ships to all 50 states" },
] as const;

// Short chip label: the generation name without the trailing " parts".
const chipLabel = (l: LinkItem) => l.label.replace(/\s+parts$/i, "");

export async function Footer() {
  const year = new Date().getFullYear();
  // Only indexable generation hubs (>= 3 fitting parts) come back, so these never go thin.
  // Cached under the catalogue tag (5-min TTL) → shared across every page, no per-request DB cost.
  const [corvetteGens, mustangGens] = await Promise.all([
    getGenerationHubLinks("corvette"),
    getGenerationHubLinks("mustang"),
  ]);
  const genMarques = [
    { marque: "Corvette", items: corvetteGens },
    { marque: "Mustang", items: mustangGens },
  ].filter((g) => g.items.length > 0);

  return (
    <footer className="relative isolate overflow-hidden border-t border-black/10 bg-[#e7e9ee] text-neutral-700 dark:border-white/10 dark:bg-brand-ink dark:text-brand-silver">
      {/* Giant wordmark watermark — a dark-mode flourish; it can't read on a light base */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-[-14%] z-0 hidden justify-center dark:flex"
        aria-hidden
      >
        <Image
          src="/brand/amp-wordmark-stacked.webp"
          alt=""
          width={459}
          height={297}
          className="footer-bip w-[min(1280px,150%)] max-w-none select-none blur-[1.5px]"
        />
      </div>
      {/* Light-waves drifting across the base at different speeds */}
      <div className="footer-wave" aria-hidden />
      {/* Torch top seam + wash */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-0 h-px bg-gradient-to-r from-transparent via-primary/55 to-transparent"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute left-1/2 top-0 z-0 h-44 w-[72%] -translate-x-1/2 bg-[radial-gradient(60%_100%_at_50%_0%,hsl(var(--primary)/0.12),transparent_72%)]"
        aria-hidden
      />

      <div className="container relative z-10 pt-16 pb-28 lg:pb-16">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          {/* Brand blurb + trust row */}
          <div>
            {/* Chrome stacked wordmark sits on a dark plate in light mode so it stays legible */}
            <Link
              href="/"
              aria-label="American Muscle Parts Direct — home"
              className="inline-block w-fit rounded-2xl bg-[#0a0b0d] p-4 leading-[0] dark:bg-transparent dark:p-0"
            >
              <Image
                src="/brand/amp-wordmark-stacked.webp"
                alt="American Muscle Parts Direct"
                width={99}
                height={64}
                className="block h-16 w-[99px] max-w-none select-none"
              />
            </Link>
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-neutral-600 dark:text-brand-chrome/80">
              Road-tested {MAKES.join(" & ")} performance and restoration parts, matched to your
              exact vehicle and shipped to all 50 states.
            </p>
            <ul className="mt-6 space-y-2.5">
              {TRUST.map((t) => (
                <li
                  key={t.label}
                  className="flex items-center gap-2.5 text-xs text-neutral-600 dark:text-brand-chrome/70"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/12 text-primary ring-1 ring-inset ring-primary/20">
                    <t.icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                  </span>
                  {t.label}
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <InstallPWA />
            </div>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.heading} aria-label={col.heading}>
              <h2 className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-neutral-900 dark:text-brand-chrome">
                {col.heading}
              </h2>
              <span className="mt-3 block h-px w-8 bg-primary/40" aria-hidden />
              <ul className="mt-4 space-y-2.5">
                {col.links.map((lnk) => (
                  <li key={lnk.href}>
                    <Link
                      href={lnk.href}
                      className="group/link inline-flex items-center text-sm text-neutral-600 transition-colors hover:text-neutral-900 dark:text-brand-chrome/70 dark:hover:text-brand-silver"
                    >
                      <span className="mr-0 h-px w-0 bg-primary transition-all duration-300 ease-smooth group-hover/link:mr-2 group-hover/link:w-4" />
                      {lnk.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* Shop by generation — the enthusiast search surface, linked site-wide. */}
        {genMarques.length > 0 && (
          <div className="mt-12 border-t border-black/10 pt-8 dark:border-white/10">
            <h2 className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-neutral-900 dark:text-brand-chrome">
              Shop by generation
            </h2>
            <span className="mt-3 block h-px w-8 bg-primary/40" aria-hidden />
            <div className="mt-5 grid gap-6 sm:grid-cols-2">
              {genMarques.map((g) => (
                <nav key={g.marque} aria-label={`${g.marque} by generation`}>
                  <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-neutral-500 dark:text-brand-chrome/60">
                    {g.marque}
                  </p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {g.items.map((it) => (
                      <li key={it.href}>
                        <Link
                          href={it.href}
                          className="inline-flex items-center rounded-full border border-black/10 bg-black/[0.03] px-3 py-1 text-xs text-neutral-700 transition-colors hover:border-primary/40 hover:text-neutral-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-brand-chrome/80 dark:hover:border-primary/50 dark:hover:text-brand-silver"
                        >
                          {chipLabel(it)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </div>
        )}

        {/* Trademark / non-affiliation disclaimer */}
        <p className="mt-14 border-t border-black/10 pt-6 text-xs leading-relaxed text-neutral-500 dark:border-white/10 dark:text-brand-chrome/55">
          {TRADEMARK_DISCLAIMER}
        </p>

        {/* Copyright + developer credit */}
        <div className="mt-6 flex flex-col-reverse items-start justify-between gap-4 sm:flex-row sm:items-center">
          <p className="text-xs text-neutral-500 dark:text-brand-chrome/55">
            © {year} {SITE.name}. All rights reserved.
          </p>

          <a
            href="mailto:kenj52974@gmail.com"
            aria-label="Contact the developer, W!CE"
            className="group inline-flex items-baseline gap-2 self-start sm:self-auto"
          >
            <span className="text-[10px] font-medium uppercase tracking-[0.4em] text-neutral-500/70 transition-opacity duration-300 group-hover:text-neutral-700 dark:text-brand-silver/30 dark:group-hover:text-brand-silver/60">
              Developed by
            </span>
            <span className="chrome-text animate-sheen font-display text-lg font-bold tracking-wide">
              W!CE
            </span>
          </a>
        </div>
      </div>
    </footer>
  );
}
